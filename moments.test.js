'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('./moments.js'),Rules=require('./rules');
const base={r:18,o:16,stability:7,votes:4,election:false,vote:false,choice:false,seats:60,round:2,active:'R',over:false,voteLine:6,minRound:4,lastRound:12};
test('early dissolution forecasts R4, not next turn; next deadline remains inspectable after the headline',()=>{
  let now={...base,election:true,stability:5};
  const m=M.shift(base,now,[],'O');assert.match(m.detail,/R4・野党手番終了時/);assert.equal(m.changes[0].after,5);
  assert.match(M.nextCount({...now,round:8}),/R8/);
});
test('a forecast crosses at 51 ruling seats (50-50 is not a majority); ties in polls do not trigger it',()=>{
 const prev={...base,seats:52},now={...base,seats:50};
 const beat=M.shift(prev,now,[],'O');assert.match(beat.title,/50対50。与党は過半数割れ/);assert.equal(beat.tone,'good');
 assert.match(M.shift(prev,{...now,seats:48},[],'O').title,/野党が過半数/);
 assert.equal(M.shift({...prev,seats:58},{...now,seats:56},[],'R'),null);
});
test('vote forecast is not vote result; a terminal handoff is owned by the result dialog',()=>{
 const q={...base,vote:true,votes:6},a={...q,votes:5};
 assert.match(M.shift(q,a,[],'R').title,/可決圏を外れた/);
 assert.match(M.shift(a,{...a,vote:false},[{type:'vote',passed:false,total:5}],'R').title,/否決/);
 assert.equal(M.shift(a,{...a,over:true},[{type:'vote',passed:false,total:5}],'R'),null);
 assert.match(M.nextCount({...a,round:12}),/採決/);assert(!M.nextCount({...a,round:12}).includes('任期満了'));
});
test('unchanged render never replays a cue; ordinary receipts display effective changes from settled resources only',()=>{
 assert.equal(M.shift(base,base,[],'R'),null);assert.equal(M.shift(base,base,[{type:'play',name:'防御'}],'O'),null);
 const m=M.shift(base,{...base,r:20,seats:64},[{type:'play',name:'討論',player:'R'}],'R');assert.deepEqual(m.changes,[{label:'与党支持率',before:18,after:20}]);
 assert.match(M.shift(base,{...base,votes:5},[{type:'play',name:'一',player:'O'},{type:'phase'}],'R').title,/手番交代/);
 assert.match(M.shift(base,{...base,votes:5},[{type:'play',name:'一',player:'O'},{type:'play',name:'二',player:'O'}],'R').title,/連続手/);
});
test('vote and scoring report the recorded verdict, not a closing-poll prediction',()=>{
 const g={state:{winner:'O',shared:{resources:{endVia:1,lastSeats:50}},log:[{type:'vote',total:7,passed:true},{type:'finalChoice',choice:'dissolve'}]},playerById:id=>({resources:{support:id==='R'?20:17}})};
 assert.match(M.why(g,Rules),/逆風下で解散.*与党20・野党17.*50議席.*届かず/);
 g.state.shared.resources.endVia=2;assert.match(M.why(g,Rules),/7票で可決.*総辞職/);
});
