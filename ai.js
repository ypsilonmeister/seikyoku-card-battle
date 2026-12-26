'use strict';
/*
 * 政局版の CPU と手番進行。対戦画面（index.html）と自動対戦（sim.js）が
 * 同じものを使う。
 *
 * エンジンの汎用 CPU（engine/cpu.js）は札の名目の量だけを採点するため、
 * 盾の札を一度も使わず、上限の回復や両者敗北になる札を選んでいた。
 * ここでは「いま出したら実際に何がどれだけ動くか」を採点する。
 * 相手の手札と山札の中身は見ない。
 */
(function (global) {

const Rules = typeof module !== 'undefined' && module.exports ? require('./rules.js') : global.SeikyokuRules;

// 解散に踏み切る支持率差。宣言のあと野党に丸1手番あるので、僅差では出さない。
const POLICY = { dissolveMargin: 3 };

const Floor=typeof module!=='undefined'&&module.exports?require('./floor'):global.SeikyokuFloor;
const MAX_SUPPORT = 20;

// Effective changes a card would make if played now, without playing it.
function preview(game, p, def) {
  const s = game.state.shared.resources;
  const opp = game.opponentsOf(p)[0];
  const d = { self: 0, opp: 0, stability: 0, shaken: 0, unity: 0, draw: 0, shieldSup: 0, shieldShk: 0, pledge: 0 };
  const gain = n => { d.self = Math.min(MAX_SUPPORT, p.resources.support + d.self + n) - p.resources.support; };
  const damage = n => {
    if (opp.resources.shieldSup >= 1) n = Math.floor(n / 2);
    d.opp -= Math.min(n, opp.resources.support);
  };
  const shake = n => {
    if (n > 0 && s.shieldShk >= 1) return;
    if (n < 0 && s.pendingVote >= 1 && p.id === 'R') n = -Math.min(Math.max(0, 2 - s.voteCutUsed), -n);
    d.shaken = Math.max(0, s.shaken + d.shaken + n) - s.shaken;
  };
  (def.effects || []).forEach(function (e) {
    if (e.op === 'resource.add') {
      if (e.resource === 'support') {
        if ((e.target || 'self') === 'self') gain(e.amount);
        else damage(-e.amount);
      } else if (e.resource === 'stability') d.stability += Math.min(10 - s.stability, e.amount);
      else if (e.resource === 'unity') d.unity = Math.max(0, Math.min(4, s.unity + e.amount)) - s.unity;
    } else if (e.op === 'resource.set') {
      if (e.resource === 'shieldSup') d.shieldSup = p.resources.shieldSup >= 1 ? 0 : 1;
      if (e.resource === 'shieldShk') d.shieldShk = s.shieldShk >= 1 ? 0 : 1;
      if (e.resource === 'pledgeDue') d.pledge = 1;
    } else if (e.op === 'card.draw') d.draw += e.amount || 1;
    else if (e.op === 'custom') {
      if(e.handler==='floorCard'){
        const f=Floor.plan(e.floorId,p.resources,opp.resources,s);
        gain(f.support);shake(f.shaken);d.unity=f.unity;d.stability=Math.min(10-s.stability,f.stability);
        d.shieldSup=f.shieldSup; d.shieldShk=f.shaken>0 && s.shieldShk ? -1 : f.shieldShk; d.pledge=f.pledgeDue;
      }
      else if (e.handler === 'damageSupport') damage(e.amount);
      else if (e.handler === 'addShaken') shake(e.amount);
      else if (e.handler === 'poll') { d.draw += 1; if (p.resources.support > opp.resources.support) gain(1); }
      else if (e.handler === 'debate') gain(p.resources.support < opp.resources.support ? 4 : 2);
      else if (e.handler === 'declareElection') d.stability -= 2;
    }
  });
  return d;
}

function scoreCard(game, p, def) {
  const s = game.state.shared.resources;
  const opp = game.opponentsOf(p)[0];
  const d = preview(game, p, def);
  const ruling = p.id === 'R';
  const stabilityAfter = s.stability + d.stability;
  if (stabilityAfter <= 0) return -1000; // クーデター（両者敗北）は自分から起こさない
  if (opp.resources.support + d.opp <= 0) return 1000;

  let score = 0;
  // 支持率: 低いほど1点が重い
  const weight = sup => (sup <= 6 ? 3 : sup <= 12 ? 2.2 : 1.7);
  score += (d.self - d.pledge) * weight(p.resources.support);
  score += -d.opp * weight(opp.resources.support);

  // 政情安定度: 残りが少ないほど減らしたくない
  if (d.stability < 0) score += d.stability * (stabilityAfter <= 2 ? 8 : stabilityAfter <= 4 ? 3.5 : 1.2);
  else score += d.stability * (s.stability <= 4 ? 3 : 0.8);

  // 不信任の票（共闘+動揺）: 可決ラインに近いほど重い
  const votes = s.unity + s.shaken;
  const moved = d.shaken + d.unity;
  const near = votes >= 4 ? 3.5 : 2.4;
  score += (ruling ? -moved : moved) * near;

  // 応手の手番: 採決を否決に、選挙を過半数に寄せる札を最優先
  const line = Rules.CONFIG.voteLine;
  if (ruling && s.pendingVote >= 1 && votes >= line && moved < 0) score += 20 * Math.min(-moved, votes - line + 1);
  if (!ruling && (s.pendingElection >= 1 || game.state.turn >= Rules.CONFIG.rounds)) {
    const diff = opp.resources.support - p.resources.support; // 与党 - 野党
    const swing = d.self - d.opp;
    if (diff >= -2 && swing > 0) score += 6 * Math.min(swing, diff + 3); // 3点勝ち越すと与党は過半数を失う
  }

  // 盾と手札
  score += d.shieldSup * (d.shieldSup<0?1.2:4);
  score += d.shieldShk * (d.shieldShk<0?(ruling?1.5:-1.5):votes>=3?7:5);
  const handAfter = p.zones.hand.length - 1;
  score += d.draw * (handAfter <= 2 ? 3.5 : handAfter <= 4 ? 2 : 0.5);

  if (def.cost) score -= def.cost.amount * 0.8;
  return score;
}

function playNormal(game, p) {
  let guard = 0;
  while (!game.state.over && guard++ < 12) {
    let best = null;
    p.zones.hand.forEach(function (c) {
      const def = game.cardDefs[c.defId];
      if (def.ur || !game.canPlay(p, c).ok) return;
      const score = scoreCard(game, p, def);
      if (score > 0 && (!best || score > best.score)) best = { uid: c.uid, score: score };
    });
    if (!best) return;
    game.playCard(p.id, best.uid);
  }
}

// 特殊札は普通の札を出したあとに判断する（票や支持率を動かしてから宣言できる）
function playSpecial(game, p) {
  if (game.state.over) return;
  const s = game.state.shared.resources;
  const card = p.zones.hand.find(function (c) { return game.cardDefs[c.defId].ur && game.canPlay(p, c).ok; });
  if (!card) return;
  if (card.defId === 'noconf') {
    if (s.unity + s.shaken >= Rules.CONFIG.voteLine) game.playCard(p.id, card.uid);
  } else if (card.defId === 'dissolve') {
    const diff = p.resources.support - game.opponentsOf(p)[0].resources.support;
    if (game.state.turn >= Rules.CONFIG.electionMinRound && game.state.turn <= Rules.CONFIG.rounds
        && s.stability > 2 && diff >= POLICY.dissolveMargin) {
      game.playCard(p.id, card.uid);
    }
  }
}

function cpuTurn(game) {
  const p = game.currentPlayer();
  playNormal(game, p);
  playSpecial(game, p);
}

function cpuFinalChoice(game) {
  Rules.applyFinalChoice(game, Rules.electionSeats(game) >= 51 ? 'dissolve' : 'resign');
}

const exported = { cpuTurn: cpuTurn, cpuFinalChoice: cpuFinalChoice, scoreCard: scoreCard, preview: preview, POLICY: POLICY };
if (typeof module !== 'undefined' && module.exports) module.exports = exported;
global.SeikyokuAi = exported;

})(typeof window !== 'undefined' ? window : globalThis);
