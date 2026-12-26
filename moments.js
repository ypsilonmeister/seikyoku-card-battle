'use strict';
// The politics desk uses public, settled facts, never either party's hand.
(function (root) {
const side = id => id === 'R' ? '与党' : '野党';
function snapshot(g, rules) {
  const s=g.state.shared.resources;
  return {r:g.playerById('R').resources.support,o:g.playerById('O').resources.support,
    stability:s.stability,votes:s.unity+s.shaken, election:!!s.pendingElection,vote:!!s.pendingVote,
    choice:!!s.finalChoice, seats:rules.electionSeats(g), round:g.state.turn, active:g.currentPlayer().id,
    over:g.state.over, voteLine:rules.CONFIG.voteLine, minRound:rules.CONFIG.electionMinRound,
    lastRound:rules.CONFIG.rounds};
}
function nextCount(s) {
  if (s.over) return '';
  const due=[];
  if(s.choice) return '不信任可決。与党は総辞職か、逆風下の即時選挙を選ぶ。';
  if(s.election)due.push('開票予定：R'+Math.max(s.round,s.minRound)+'・野党手番終了時');
  if(s.vote) due.push('不信任採決：与党の応手終了時（現在'+s.votes+'票／必要'+s.voteLine+'票）');
  if(!due.length && s.round===s.lastRound)due.push('最終ラウンド。未決着なら任期満了選挙');
  return due.join(' ／ ');
}
function shift(a,b,events,me){
  if(!a||!b||b.over)return null; // The result dialog owns the terminal beat.
  const tone = winner=> winner===me?'good':'bad';
  const changes=(items)=>items.filter(x=>x.before!==x.after);
  const diff=(label,k)=>({label,before:a[k],after:b[k]});
  const vote=events.find(e=>e.type==='vote');
  if(vote)return {title:vote.passed?'不信任可決。与党の最終判断へ':'不信任案、否決',detail:'採決は'+vote.total+'票、必要'+b.voteLine+'票。'+(vote.passed?'総辞職か、逆風下の解散か。':'野党の支持率に否決の反動。'),tone:tone(vote.passed?'O':'R'),major:true,changes:changes([diff('野党支持率','o')])};
  if(!a.election&&b.election)return {title:'解散を宣言。まだ勝者はいない',detail:'与党の予測は'+b.seats+'議席。'+nextCount(b)+'。',tone:'warning',major:true,changes:changes([diff('政情安定度','stability')])};
  if(!a.vote&&b.vote)return {title:'不信任案を提出',detail:nextCount(b)+'。まだ採決ではありません。',tone:'warning',major:true};
  if(a.stability>2&&b.stability<=2)return {title:'政情が危機水域に',detail:'安定度0で、議席にかかわらず両者敗北。',tone:'warning',major:true,changes:[diff('政情安定度','stability')]};
  if(a.vote&&b.vote&&(a.votes>=b.voteLine)!==(b.votes>=b.voteLine))return {title:b.votes>=b.voteLine?'不信任、可決圏へ':'与党の応手で可決圏を外れた',detail:'採決は与党手番の終わり。必要'+b.voteLine+'票。',major:true,tone:tone(b.votes>=b.voteLine?'O':'R'),changes:[diff('賛成見込み','votes')]};
  // A tie in opinion polls is not a tie in seats; only a majority crossing gets this headline.
  if(!a.choice&&!b.choice&&(a.seats>=51)!==(b.seats>=51))return {title:b.seats>=51?'与党が過半数を取り戻す見込み':b.seats===50?'50対50。与党は過半数割れの見込み':'野党が過半数の見込みに',detail:(b.election?'解散予告中。':'現在の支持率で試算。')+'与党の過半数ラインは51議席。まだ開票前。',major:b.election,tone:tone(b.seats>=51?'R':'O'),changes:changes([diff('与党予測議席','seats'),diff('与党支持率','r'),diff('野党支持率','o')])};
  // A played card's ordinary receipt: only show actual movement after caps and shields.
  // Multiple CPU plays are one handoff; do not attach the whole swing to its last card.
  const plays=events.filter(e=>e.type==='play');
  if(plays.length){
    const moved=changes([diff('与党支持率','r'),diff('野党支持率','o'),diff('賛成見込み','votes'),diff('政情安定度','stability')]);
    if(moved.length)return {title:events.some(e=>e.type==='phase'||e.type==='environment.play')?'手番交代までの変化':plays.length===1?'《'+plays[0].name+'》':side(plays[0].player)+'の連続手（'+plays.length+'枚）',detail:'',tone:'neutral',changes:moved.slice(0,3)};
  }
  return null;
}
function why(g,rules){
  const s=g.state.shared.resources, log=g.state.log;
  const vote=log.slice().reverse().find(e=>e.type==='vote');
  const choice=log.slice().reverse().find(e=>e.type==='finalChoice');
  if(g.state.winner==='all-lose')return '政情安定度が0に。支持率や議席ではなく、両陣営が政権を失いました。';
  if(s.endVia===2)return '不信任採決は'+(vote?vote.total+'票で':'')+'可決。与党は解散ではなく総辞職を選びました。';
  if(s.endVia===1||s.endVia===3){
    const method=s.endVia===3?'任期満了':choice&&choice.choice==='dissolve'?'不信任可決後、与党が逆風下で解散':'解散予告後の投開票';
    return method+'。開票時の支持率は与党'+g.playerById('R').resources.support+'・野党'+g.playerById('O').resources.support+'。与党'+s.lastSeats+'議席は'+(s.lastSeats>=51?'過半数51に到達。':'過半数51に届かず。');
  }
  return side(g.state.winner==='R'?'O':'R')+'の支持率が0に。選挙を待たず決着しました。';
}
const api={snapshot,nextCount,shift,why};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.SeikyokuMoments=api;
})(typeof window!=='undefined'?window:globalThis);
