'use strict';
/*
 * Seikyoku card pack — data only (cards-v0.2 + events v0.1, 2026-12-24).
 * Effects that the engine vocabulary cannot express directly (support
 * damage halved by a rebuttal shield, shaken moves with the forecast-vote
 * cap, the election / vote procedures) go through named handlers in
 * rules.js; the cards only reference the handler names.
 *
 * Types: C = common (共通), R = ruling-only (与党), O = opposition-only (野党),
 * E = event deck (出来事, environment).
 */
(function (global) {

function cost(n) { return { resource: 'energy', amount: n }; }

function buildCards() {
  const defs = {
    // --- common ---
    poll:     { id: 'poll', name: '世論調査', type: 'C', glyph: '調', cost: cost(1),
      text: '1枚引く。支持率でリードしていれば自分の支持率+1',
      effects: [{ op: 'custom', handler: 'poll', scoreHint: 5 }] },
    speech:   { id: 'speech', name: '街頭演説', type: 'C', glyph: '演', cost: cost(2),
      text: '自分の支持率+3',
      effects: [{ op: 'resource.add', resource: 'support', amount: 3, target: 'self' }] },
    policy:   { id: 'policy', name: '政策アピール', type: 'C', glyph: '策', cost: cost(2),
      text: '自分の支持率+2、政情安定度+1',
      effects: [
        { op: 'resource.add', resource: 'support', amount: 2, target: 'self' },
        { op: 'resource.add', resource: 'stability', amount: 1, target: 'self' },
      ] },
    rebuttal: { id: 'rebuttal', name: '反論会見', type: 'C', glyph: '反', cost: cost(1),
      text: '次の自分の支持率ダメージを半分にする',
      effects: [{ op: 'resource.set', resource: 'shieldSup', amount: 1, target: 'self' }] },
    media:    { id: 'media', name: 'メディア露出', type: 'C', glyph: '媒', cost: cost(2),
      text: '2枚引く',
      effects: [{ op: 'card.draw', amount: 2, target: 'self' }] },
    pledge:   { id: 'pledge', name: '公約発表', type: 'C', glyph: '約', cost: cost(2),
      text: '自分の支持率+4。次の自分の手番開始時に支持率-1',
      effects: [
        { op: 'resource.add', resource: 'support', amount: 4, target: 'self' },
        { op: 'resource.set', resource: 'pledgeDue', amount: 1, target: 'self' },
      ] },
    negative: { id: 'negative', name: 'ネガティブキャンペーン', type: 'C', glyph: '黒', cost: cost(2),
      text: '相手の支持率-3、自分の支持率-1',
      effects: [
        { op: 'custom', handler: 'damageSupport', amount: 3, target: 'opponent', scoreHint: 7 },
        { op: 'resource.add', resource: 'support', amount: -1, target: 'self' },
      ] },
    scandal:  { id: 'scandal', name: 'スキャンダル暴露', type: 'C', glyph: '醜', cost: cost(3),
      text: '相手の支持率-4、政情安定度-1',
      effects: [
        { op: 'custom', handler: 'damageSupport', amount: 4, target: 'opponent', scoreHint: 9 },
        { op: 'resource.add', resource: 'stability', amount: -1, target: 'self' },
      ] },

    // --- ruling only ---
    dissolve:  { id: 'dissolve', name: '解散総選挙', type: 'R', ur: true, glyph: '解', cost: cost(0),
      text: '特殊札。予告選挙を宣言する（最速4ラウンド・相手の手番を挟んで投開票、撤回不可）。政情安定度-2',
      playCondition: { resource: 'pendingElection', op: '==', value: 0, target: 'self' },
      effects: [{ op: 'custom', handler: 'declareElection', scoreHint: 0 }] },
    reshuffle: { id: 'reshuffle', name: '内閣改造', type: 'R', glyph: '造', cost: cost(3),
      text: '動揺-2、自分の支持率+1',
      effects: [
        { op: 'custom', handler: 'addShaken', amount: -2, scoreHint: 6 },
        { op: 'resource.add', resource: 'support', amount: 1, target: 'self' },
      ] },
    unityChk:  { id: 'unityChk', name: '結束確認', type: 'R', glyph: '結', cost: cost(2),
      text: '動揺-1',
      effects: [{ op: 'custom', handler: 'addShaken', amount: -1, scoreHint: 3 }] },
    bill:      { id: 'bill', name: '法案成立', type: 'R', glyph: '法', cost: cost(3),
      text: '自分の支持率+3、政情安定度+1',
      effects: [
        { op: 'resource.add', resource: 'support', amount: 3, target: 'self' },
        { op: 'resource.add', resource: 'stability', amount: 1, target: 'self' },
      ] },
    answer:    { id: 'answer', name: '大臣答弁', type: 'R', glyph: '弁', cost: cost(2),
      text: '相手の次の動揺増加を1回無効にする',
      effects: [{ op: 'resource.set', resource: 'shieldShk', amount: 1, target: 'self' }] },
    budget:    { id: 'budget', name: '補正予算', type: 'R', glyph: '予', cost: cost(4),
      text: '自分の支持率+4、政情安定度-1',
      effects: [
        { op: 'resource.add', resource: 'support', amount: 4, target: 'self' },
        { op: 'resource.add', resource: 'stability', amount: -1, target: 'self' },
      ] },
    divide:    { id: 'divide', name: '野党分断', type: 'R', glyph: '分', cost: cost(2),
      text: '野党の共闘-1',
      effects: [{ op: 'resource.add', resource: 'unity', amount: -1, target: 'self' }] },

    // --- opposition only ---
    noconf:   { id: 'noconf', name: '不信任案', type: 'O', ur: true, glyph: '否', cost: cost(0),
      text: '特殊札。予告採決（与党の応手1手番→採決）。可決ラインは共闘+動揺≧7。否決なら自分の支持率-3',
      playCondition: { resource: 'pendingVote', op: '==', value: 0, target: 'self' },
      effects: [{ op: 'custom', handler: 'submitVote', scoreHint: 0 }] },
    pursue:   { id: 'pursue', name: '追及質問', type: 'O', glyph: '追', cost: cost(2),
      text: '動揺+1、与党の支持率-1',
      effects: [
        { op: 'custom', handler: 'addShaken', amount: 1, scoreHint: 5 },
        { op: 'custom', handler: 'damageSupport', amount: 1, target: 'opponent', scoreHint: 2 },
      ] },
    witness:  { id: 'witness', name: '証人喚問', type: 'O', glyph: '喚', cost: cost(3),
      text: '動揺+2、政情安定度-1',
      effects: [
        { op: 'custom', handler: 'addShaken', amount: 2, scoreHint: 7 },
        { op: 'resource.add', resource: 'stability', amount: -1, target: 'self' },
      ] },
    scandalP: { id: 'scandalP', name: 'スキャンダル追及', type: 'O', glyph: '糾', cost: cost(3),
      text: '与党の支持率-3、動揺+1、政情安定度-1',
      effects: [
        { op: 'custom', handler: 'damageSupport', amount: 3, target: 'opponent', scoreHint: 7 },
        { op: 'custom', handler: 'addShaken', amount: 1, scoreHint: 3 },
        { op: 'resource.add', resource: 'stability', amount: -1, target: 'self' },
      ] },
    unite:    { id: 'unite', name: '野党共闘', type: 'O', glyph: '共', cost: cost(2),
      text: '共闘+1',
      effects: [{ op: 'resource.add', resource: 'unity', amount: 1, target: 'self' }] },
    adjust:   { id: 'adjust', name: '候補者調整', type: 'O', glyph: '調', cost: cost(3),
      text: '共闘+1、自分の支持率+2',
      effects: [
        { op: 'resource.add', resource: 'unity', amount: 1, target: 'self' },
        { op: 'resource.add', resource: 'support', amount: 2, target: 'self' },
      ] },
    counter:  { id: 'counter', name: '対案提出', type: 'O', glyph: '案', cost: cost(2),
      text: '自分の支持率+2、共闘+1',
      effects: [
        { op: 'resource.add', resource: 'support', amount: 2, target: 'self' },
        { op: 'resource.add', resource: 'unity', amount: 1, target: 'self' },
      ] },
    debate:   { id: 'debate', name: '党首討論', type: 'O', glyph: '論', cost: cost(3),
      text: '支持率で劣勢なら+4、そうでなければ+2',
      effects: [{ op: 'custom', handler: 'debate', scoreHint: 7 }] },
  };

  // --- event deck (出来事): fired by the environment phase, once per round ---
  const EV = function (id, name, headline) {
    defs[id] = { id: id, name: name, type: 'E', headline: headline,
      effects: [{ op: 'custom', handler: 'resolveEvent', event: id }] };
  };
  EV('evGaffe',    '大臣の失言',             '【速報】大臣「国民が米を買う姿など見たことがない」');
  EV('evSlush',    '裏金問題の発覚',         '【速報】派閥の裏金キックバック疑惑');
  EV('evNoMemory', '記憶にございません',     '【速報】証人喚問、答弁は「記憶にございません」の連発');
  EV('evFaction',  '派閥の足の引っ張り合い', '【速報】総裁選前倒しの観測気球');
  EV('evRambling', '答弁の迷走',             '【速報】首相、聞かれていないことに3回答える');
  EV('evTax',      '増税まっしぐら',         '【速報】「増税メガネ」のあだ名が定着');
  EV('evBoomerang','ブーメラン',             '【速報】野党の追及、過去の自党の発言がそのまま証拠に');
  EV('evBoycott',  '審議拒否',               '【速報】プラカードを掲げて退席、審議は空転 世論は冷ややか');
  EV('evSpat',     '共闘の内輪もめ',         '【速報】野党党首同士、SNSで応酬');
  EV('evNitpick',  '揚げ足取り',             '【速報】本日の追及は漢字の読み間違いのみ');
  EV('evNoPlan',   '対案なき批判',           '【速報】「反対」の唱和で委員会が終了');
  EV('evLateNotice','質問通告の遅れ',        '【速報】通告は深夜、官僚の待機が報道される');
  EV('evBunshun',  '文春砲',                 '【速報】文春砲、今週は支持率リード側を直撃');
  EV('evBunshunMiss','文春砲は誤報だった',   '【速報】先週の記事は誤報と判明 撃たれた側に同情票');
  EV('evDisaster', '大災害の発生',           '【速報】大規模な災害が発生 対応に追われる');
  EV('evEconomy',  '景気の追い風',           '【速報】景気指標が改善 政権の手柄とは限らないが数字は味方');
  return defs;
}

const DECK_RECIPE = {
  C: { poll: 3, speech: 3, policy: 3, rebuttal: 1, media: 2, pledge: 2, negative: 2, scandal: 2 },
  R: { dissolve: 1, reshuffle: 2, unityChk: 2, bill: 2, answer: 2, budget: 1, divide: 2 },
  O: { noconf: 1, pursue: 2, witness: 2, scandalP: 2, unite: 2, adjust: 1, counter: 1, debate: 1 },
};
function expand(recipe) {
  const out = [];
  for (const src of [DECK_RECIPE.C, recipe]) {
    for (const k in src) for (let i = 0; i < src[k]; i++) out.push(k);
  }
  return out;
}
function buildDeckIds(playerId) { return expand(DECK_RECIPE[playerId]); }
function buildEventIds() {
  return ['evGaffe','evSlush','evNoMemory','evFaction','evRambling','evTax',
    'evBoomerang','evBoycott','evSpat','evNitpick','evNoPlan','evLateNotice',
    'evBunshun','evBunshunMiss','evDisaster','evEconomy'];
}

const exported = { buildCards: buildCards, buildDeckIds: buildDeckIds, buildEventIds: buildEventIds };
if (typeof module !== 'undefined' && module.exports) module.exports = exported;
global.SeikyokuCards = exported;

})(typeof window !== 'undefined' ? window : globalThis);
