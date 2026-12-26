'use strict';
// Forecast the selected, visible card in a throwaway parliament. The actual card
// handlers run, but there are no hidden hands, draw piles, event draws or live RNG.
(function (root) {
const sharedKeys=['stability','unity','shaken','shieldShk','pendingVote','voteFiled','voteCutUsed','pendingElection','finalChoice'];
const perSideKeys=['support','energy','shieldSup','pledgeDue'];
const side=id=>id==='R'?'与党':'野党';
const snap=(g,R)=>({stability:g.state.shared.resources.stability,r:g.playerById('R').resources.support,
  o:g.playerById('O').resources.support,shaken:g.state.shared.resources.shaken,unity:g.state.shared.resources.unity,
  votes:g.state.shared.resources.unity+g.state.shared.resources.shaken,seats:R.electionSeats(g)});
function preview(g,id,defId,Engine,R) {
  const sim=Engine.createGame({rules:R.buildRules(()=>[],[]),cardDefs:g.cardDefs,players:[{id:'R'},{id:'O'}],seed:1});
  sim.state.turn=g.state.turn;
  sim.state.currentPlayerIndex=id==='R'?0:1; sim.state.phaseIndex=1;
  for(const k of sharedKeys)sim.state.shared.resources[k]=g.state.shared.resources[k];
  for(const pid of ['R','O'])for(const k of perSideKeys)sim.playerById(pid).resources[k]=g.playerById(pid).resources[k];
  const c=sim.giveCard(id,defId),a=snap(sim,R),actor=sim.playerById(id),energy=actor.resources.energy;
  const chk=sim.canPlay(actor,c);
  if(!chk.ok)return {ok:false,why:chk.reason==='cannot pay cost'?'世論が足りません（必要 '+g.cardDefs[defId].cost.amount+'・現在 '+energy+'）。':'発動条件を満たしていません。',changes:[],notes:[],effects:[]};
  sim.playCard(id,c.uid); const b=snap(sim,R),s=sim.state.shared.resources;
  const changes=[['政情安定度','stability'],['与党支持率','r'],['野党支持率','o'],['動揺','shaken'],['共闘','unity']]
    .filter(([,k])=>a[k]!==b[k]).map(([label,k])=>({label,before:a[k],after:b[k]}));
  const notes=[],effects=[],coup=sim.state.winner==='all-lose';
  if(coup)notes.push('この一手でクーデター。選挙・不信任・支持率による決着より先に両者が敗北します。');
  else if(sim.state.over)notes.push(side(sim.state.winner)+'の勝利が確定します。');
  else {
    notes.push('今の支持率で選挙なら（与党／野党）：'+a.seats+'／'+(100-a.seats)+' → '+b.seats+'／'+(100-b.seats)+' 議席。確定値ではありません。');
    if(s.pendingVote||b.votes!==a.votes||defId==='noconf')notes.push('不信任票の見込み：'+a.votes+' → '+b.votes+'（可決は'+R.CONFIG.voteLine+'票）。採決は提出後、与党の応手が終わったとき。');
    if(b.stability===1)notes.push('安定度は残り1。さらに1下がると両者敗北。');
    if(defId==='dissolve')notes.push('予告は取り消せません。最速R'+Math.max(g.state.turn,R.CONFIG.electionMinRound)+'の野党手番終了時に開票。');
  }
  for(const [pid,key,label,yes,no] of [['R','shieldSup','与党・反論会見','次の支持率ダメージ半減','半減を消費'],['O','shieldSup','野党・反論会見','次の支持率ダメージ半減','半減を消費'],[id,'pledgeDue','公約の反動','次の自分の手番に支持率−1','解除']]){
    const old=g.playerById(pid).resources[key],v=sim.playerById(pid).resources[key]; if(old!==v)effects.push({label,detail:v?yes:no,tone:'neutral'});
  }
  const combo=sim.state.log.find(e=>e.type==='floor.combo');
  if(combo)notes.push('成立する連携：'+combo.detail);
  if(s.shieldShk!==g.state.shared.resources.shieldShk)effects.push({label:'大臣答弁',detail:s.shieldShk?'次の動揺増加を無効':'防御を消費',tone:'neutral'});
  return {ok:true,energy,expense:energy-actor.resources.energy,changes,notes,effects,coup,after:b,before:a};
}
const api={preview}; if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.SeikyokuPreview=api;
})(typeof window!=='undefined'?window:globalThis);
