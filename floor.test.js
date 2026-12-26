'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('./engine/engine'),R=require('./rules'),C=require('./cards'),P=require('./preview'),A=require('./ai');
const fresh=(side='R')=>{
 const g=E.createGame({rules:R.buildRules(C.buildDeckIds,C.buildEventIds()),cardDefs:C.buildCards(),players:[{id:'R'},{id:'O'}],seed:400});
 g.start();g.advancePhase();g.state.currentPlayerIndex=side==='R'?0:1;g.state.turn=5;
 for(const p of g.state.players)Object.assign(p.resources,{support:15,energy:10});
 Object.assign(g.state.shared.resources,{shaken:0,stability:6,unity:1,shieldShk:0});return g;
};
const play=(g,id)=>{const side=g.currentPlayer().id,c=g.giveCard(side,id);assert.ok(g.canPlay(g.currentPlayer(),c).ok);g.playCard(side,c.uid);};
const combos=g=>g.state.log.filter(x=>x.type==='floor.combo').map(x=>x.card);
test('both 30-card decks keep each old design and exactly 1 dissolution / 2 motion copies',()=>{
 const defs=C.buildCards();for(const side of ['R','O']){const d=C.buildDeckIds(side);assert.equal(d.length,30);
 for(const [id,def] of Object.entries(defs).filter(([,v])=>v.type==='C'||v.type===side))assert.ok(d.includes(id),id);
 assert.equal(d.filter(id=>id===(side==='R'?'dissolve':'noconf')).length,side==='R'?1:2);}
 assert.equal(Object.keys(defs).filter(id=>defs[id].art).length,6);
});
test('pledge into schedule clears debt once, including at max support; ordinary schedule never claims a combo',()=>{
 const g=fresh();play(g,'schedule');assert.deepEqual(combos(g),[]);play(g,'pledge');play(g,'schedule');assert.deepEqual(combos(g),['schedule']);assert.equal(g.currentPlayer().resources.pledgeDue,0);assert.equal(g.state.shared.resources.stability,7);
});
test('roundtable consumes rebuttal only when stability can gain an extra point',()=>{
 for(const [st,after,shield,flash] of [[8,10,0,true],[9,10,1,false],[10,10,1,false]]){
  const g=fresh();g.state.shared.resources.stability=st;play(g,'rebuttal');play(g,'roundtable');assert.equal(g.state.shared.resources.stability,after);assert.equal(g.currentPlayer().resources.shieldSup,shield);assert.equal(combos(g).length>0,flash);
 }
});
test('memorandum trades ministerial shield for one unity, not when unity is zero',()=>{
 for(const u of [0,2]){const g=fresh();g.state.shared.resources.unity=u;play(g,'answer');play(g,'memorandum');assert.equal(g.state.shared.resources.shieldShk,u?0:1);assert.equal(g.state.shared.resources.unity,u?1:0);}
});
test('roll call triggers only when it really moves 6 to 5 in the response window',()=>{
 for(const [vote,cut,sh,flash] of [[1,0,4,true],[1,1,4,true],[1,2,4,false],[0,0,4,false],[1,0,5,false],[1,0,0,false]]){
  const g=fresh(),s=g.state.shared.resources;Object.assign(s,{pendingVote:vote,voteCutUsed:cut,shaken:sh,unity:2});play(g,'rollcall');assert.equal(combos(g).length>0,flash);assert.equal(g.currentPlayer().resources.support,flash?17:15);if(!sh)assert.equal(s.voteCutUsed,0);
 }
});
test('opposition converts a vote to a stumping swing only with genuine deficit and spare unity',()=>{
 for(const [o,u,after,remaining,flash] of [[13,2,17,1,true],[14,2,15,2,false],[13,1,14,1,false],[18,2,19,2,false]]){
  const g=fresh('O');g.currentPlayer().resources.support=o;g.state.shared.resources.unity=u;play(g,'relay');assert.equal(g.currentPlayer().resources.support,after);assert.equal(g.state.shared.resources.unity,remaining);assert.equal(combos(g).length>0,flash);
 }
});
test('transcript turns actual ministerial block into support; neither a double shake nor a fake bonus at 20',()=>{
 for(const [shield,sup,sh,after,flash] of [[0,18,1,18,false],[1,18,0,20,true],[1,20,0,20,false]]){
  const g=fresh('O');g.state.shared.resources.shieldShk=shield;g.currentPlayer().resources.support=sup;play(g,'transcript');assert.equal(g.state.shared.resources.shaken,sh);assert.equal(g.currentPlayer().resources.support,after);assert.equal(combos(g).length>0,flash);
 }
});
test('CPU and player forecast match settled expansion effects across boundary states',()=>{
 for(const side of ['R','O'])for(const id of C.buildDeckIds(side).filter(x=>C.buildCards()[x].art))for(let n=0;n<20;n++){
  const g=fresh(side),r=g.currentPlayer().resources,s=g.state.shared.resources;
  Object.assign(r,{support:11+n%10,pledgeDue:n%2,shieldSup:n%2});Object.assign(s,{shaken:n%5,unity:n%5,stability:5+n%6,pendingVote:n%2,shieldShk:n%2,voteCutUsed:n%3});
  const b={support:r.support,stability:s.stability,shaken:s.shaken,unity:s.unity,shieldSup:r.shieldSup,shieldShk:s.shieldShk,pledgeDue:r.pledgeDue};
  const a=A.preview(g,g.currentPlayer(),g.cardDefs[id]),x=P.preview(g,side,id,E,R);play(g,id);
  for(const [field,actual] of Object.entries({self:r.support-b.support,stability:s.stability-b.stability,shaken:s.shaken-b.shaken,unity:s.unity-b.unity,shieldSup:r.shieldSup-b.shieldSup,shieldShk:s.shieldShk-b.shieldShk,pledge:r.pledgeDue-b.pledgeDue}))assert.equal(a[field],actual,id+':'+field);
  assert.equal(x.after[side==='R'?'r':'o'],r.support);assert.equal(x.notes.some(s=>s.startsWith('成立する連携')),combos(g).length>0);
 }
});
