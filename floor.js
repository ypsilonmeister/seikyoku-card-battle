'use strict';
// The floor desk: one public-state plan used for adjudication, CPU and previews.
// Regular resource bounds and shaken/vote protection are enforced in rules.js.
(function(root){
function plan(id,r,other,s){
  const p={support:0,stability:0,shaken:0,unity:0,pledgeDue:0,shieldSup:0,shieldShk:0,combo:''};
  switch(id){
    case 'schedule':
      p.support=1;
      if(r.pledgeDue){p.pledgeDue=-1;p.stability=1;p.combo='工程表で公約を履行。次の手番の反動を取り消した。';}
      break;
    case 'roundtable':
      p.stability=1;
      if(r.shieldSup && s.stability<=8){p.shieldSup=-1;p.stability=3;p.combo='反論の枠を円卓に譲り、政情安定度を追加で回復。';}
      break;
    case 'memorandum':
      p.shaken=-1;
      if(s.shieldShk && s.unity>0){p.shieldShk=-1;p.unity=-1;p.combo='答弁の備えを交渉に転用。野党の共闘を1減らした。';}
      break;
    case 'rollcall': {
      p.shaken=-1;
      const canCut=s.shaken>0 && s.voteCutUsed<2;
      if(s.pendingVote && canCut && s.shaken+s.unity===6 && r.support<20){p.support=2;p.combo='点呼で可決圏の6票を崩し、与党の支持率が回復。';}
      break;
    }
    case 'relay':
      p.support=1;
      if(s.unity>=2 && other.support-r.support>=2){p.unity=-1;p.support=4;p.combo='共闘を1使い、合同演説で野党の支持率を上積み。';}
      break;
    case 'transcript':
      p.shaken=1;
      if(s.shieldShk && r.support<20){p.support=2;p.combo='動揺は答弁で防がれたが、議事録を示して野党の支持率が回復。';}
      break;
    default: throw Error('unknown floor card: '+id);
  }
  return p;
}
const api={plan};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.SeikyokuFloor=api;
})(typeof window!=='undefined'?window:globalThis);
