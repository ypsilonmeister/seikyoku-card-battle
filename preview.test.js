'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Engine=require('./engine/engine'),R=require('./rules'),C=require('./cards'),P=require('./preview');
function base(side){const g=Engine.createGame({rules:R.buildRules(C.buildDeckIds,C.buildEventIds()),cardDefs:C.buildCards(),players:[{id:'R'},{id:'O'}],seed:18});
 g.start();g.advancePhase();g.state.currentPlayerIndex=side==='R'?0:1;g.state.turn=6;
 Object.assign(g.state.shared.resources,{stability:7,shaken:4,unity:2});
 for(const p of g.state.players)Object.assign(p.resources,{support:15,energy:10});
 return g;}
test('every legal visible card, both factions: preview matches adjudication without touching live RNG, deck, log or resources',()=>{
 for(const side of ['R','O'])for(const id of new Set(C.buildDeckIds(side))){
  const g=base(side),c=g.giveCard(side,id),before=JSON.stringify(g.state),oldRng=g.rng;
  g.rng=()=>{throw Error('preview used live RNG')};
  const x=P.preview(g,side,id,Engine,R);g.rng=oldRng;assert.equal(JSON.stringify(g.state),before,id);
  assert(x.ok,id);g.playCard(side,c.uid);
  assert.equal(x.after.r,g.playerById('R').resources.support,id);assert.equal(x.after.o,g.playerById('O').resources.support,id);
  assert.equal(x.after.seats,R.electionSeats(g),id);for(const k of ['shaken','stability','unity'])assert.equal(x.after[k],g.state.shared.resources[k],id);
  assert.equal(x.coup,g.state.winner==='all-lose',id);
 }
});
test('stability 1 simultaneous support 0, pending election: warn both lose; dissolution −2 is lethal at 2 and safe at 3',()=>{
 const g=base('O');g.state.shared.resources.stability=1;g.state.shared.resources.pendingElection=1;
 g.playerById('R').resources.support=3;const x=P.preview(g,'O','scandal',Engine,R);
 assert.equal(x.coup,true);assert.equal(x.after.r,0);assert.match(x.notes.join(''),/両者が敗北/);assert(!x.notes.join('').includes('選挙なら'));
 g.state.shared.resources.pendingElection=0;for(const n of [2,3]){g.state.shared.resources.stability=n;assert.equal(P.preview(g,'R','dissolve',Engine,R).coup,n===2);}
});
test('shield / response cap use actual handlers; support cap and 50-seat forecast respected',()=>{
 const g=base('R');g.state.shared.resources.pendingVote=1;g.state.shared.resources.voteCutUsed=1;
 assert.equal(P.preview(g,'R','reshuffle',Engine,R).after.shaken,3);
 g.playerById('O').resources.shieldSup=1;
 assert.equal(P.preview(g,'R','scandal',Engine,R).after.o,13);
 g.playerById('O').resources.support=18;assert.equal(P.preview(g,'R','media',Engine,R).after.seats,50);
 g.state.shared.resources.shieldShk=1; assert.equal(P.preview(g,'O','witness',Engine,R).after.shaken,4);
 g.playerById('R').resources.support=20; assert.equal(P.preview(g,'R','speech',Engine,R).after.r,20);
});
test('unavailable cards explain cost or condition and expose no forecast',()=>{const g=base('R');
 g.playerById('R').resources.energy=0;assert.match(P.preview(g,'R','scandal',Engine,R).why,/必要 3・現在 0/);
 g.state.shared.resources.pendingElection=1;assert.equal(P.preview(g,'R','dissolve',Engine,R).ok,false);
});
