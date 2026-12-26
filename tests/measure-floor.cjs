'use strict';
// Compare independent checkouts: node tests/measure-floor.cjs <checkout> [firstSeed] [count]
const path=require('node:path'),src=path.resolve(process.argv[2]||'.');
const E=require(path.join(src,'engine/engine.js')),R=require(path.join(src,'rules.js')),C=require(path.join(src,'cards.js')),A=require(path.join(src,'ai.js'));
const first=Number(process.argv[3]||10000),count=Number(process.argv[4]||2000),wins={},comboUses={},cardUses={};
let unfinished=0, comboGames=0;
for(let i=first;i<first+count;i++){
 const g=E.createGame({rules:R.buildRules(C.buildDeckIds,C.buildEventIds()),cardDefs:C.buildCards(),players:[{id:'R'},{id:'O'}],seed:i});
 g.start();g.advancePhase();
 for(let n=0;!g.state.over && n<100;n++){
  A.cpuTurn(g);if(g.state.over)break;
  g.advancePhase();
  if(!g.state.over && g.state.shared.resources.finalChoice)A.cpuFinalChoice(g);
  if(!g.state.over)g.advancePhase();
 }
 const player=g.state.winner;if(!player){unfinished++;continue;}wins[player]=(wins[player]||0)+1;
 let combo=false;
 for(const e of g.state.log){
  if(e.type==='floor.combo'){comboUses[e.card]=(comboUses[e.card]||0)+1;combo=true;}
  if(e.type==='play'&&g.cardDefs[e.card].effects.some(x=>x.handler==='floorCard'))cardUses[e.card]=(cardUses[e.card]||0)+1;
 }
 if(combo)comboGames++;
}
console.log(JSON.stringify({first,count,wins,unfinished,comboGames,cardUses,comboUses},null,2));
