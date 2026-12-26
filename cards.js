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

// Card art: [glyph, gradient-from, gradient-to]. The screen renders the
// art band from these three values, so every card has its own face
// without external image assets. (Raster art can replace this later
// per card, the same way jinken swapped its art in.)
const ART = {
  schedule: ['程','#9b7346','#372918'], roundtable:['卓','#277263','#12342d'],
  memorandum:['覚','#476999','#1c2a3c'], rollcall:['点','#365d74','#192c3a'],
  relay:['継','#a95843','#432321'], transcript:['録','#835886','#342138'],
  poll:     ['調', '#3d6fb4', '#16283f'],
  speech:   ['演', '#b4532a', '#4a2110'],
  policy:   ['策', '#2a7a6b', '#10332c'],
  rebuttal: ['反', '#5c5fb4', '#22234a'],
  media:    ['媒', '#8a6d2f', '#3d2f10'],
  pledge:   ['約', '#2a8a4a', '#103d20'],
  negative: ['黒', '#3a3f4a', '#101216'],
  scandal:  ['醜', '#7a2a4a', '#33101f'],
  dissolve: ['解', '#c9a24b', '#54420f'],
  reshuffle:['造', '#4a6b8a', '#1c2a38'],
  unityChk: ['結', '#2a6b4a', '#0f2b1d'],
  bill:     ['法', '#2a5444', '#12291f'],
  answer:   ['弁', '#54687a', '#232e38'],
  budget:   ['予', '#8a7a2a', '#38300f'],
  divide:   ['分', '#6b2a7a', '#2b1033'],
  noconf:   ['否', '#c94b4b', '#4d1214'],
  pursue:   ['追', '#9e2a2b', '#4d1214'],
  witness:  ['喚', '#7a4a2a', '#33200f'],
  scandalP: ['糾', '#8a2a3d', '#380f18'],
  unite:    ['共', '#2a7a8a', '#0f3038'],
  adjust:   ['調', '#4a7a5c', '#1d3325'],
  counter:  ['案', '#2a5c7a', '#0f2733'],
  debate:   ['論', '#7a2a5c', '#330f27'],
};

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
      afterPlay: 'removed', // 会期に1回。使った札は捨て札に戻さない
      text: '特殊札（会期に1回）。予告採決（与党の応手1手番→採決）。可決ラインは共闘+動揺≧6。可決後の解散は与党に逆風。否決なら自分の支持率-3',
      playCondition: [
        { resource: 'pendingVote', op: '==', value: 0, target: 'self' },
        { resource: 'voteFiled', op: '==', value: 0, target: 'self' },
      ],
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

  // One copy replaces a duplicate, never a special or the final copy of an older card.
  for(const [id,name,type,n,text] of [
    ['schedule','公約の工程表','C',1,'支持率+1。公約の反動が残っていれば取り消し、安定度+1。'],
    ['roundtable','円卓協議','C',2,'安定度+1。安定度8以下で反論会見の盾があれば、盾を使って代わりに+3。'],
    ['memorandum','連立の覚書','R',2,'動揺−1。共闘があれば大臣答弁の盾を共闘−1と交換。'],
    ['rollcall','議場の点呼','R',2,'動揺−1。採決の応手で6票を5票に減らせたら支持率+2。'],
    ['relay','持ち回り演説','O',2,'支持率+1。2点以上の劣勢で共闘2以上なら、共闘を1使い代わりに支持率+4。'],
    ['transcript','議事録の照合','O',2,'動揺+1。大臣答弁に防がれたら、代わりに野党の支持率+2。']
  ]) defs[id]={id,name,type,cost:cost(n),text,art:'assets/cards/'+id+'.svg',effects:[{op:'custom',handler:'floorCard',floorId:id}]};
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
  EV('evTax',      '増税まっしぐら',         '【速報】首相に「歩く増税」のあだ名が定着');
  EV('evBoomerang','ブーメラン',             '【速報】野党の追及、過去の自党の発言がそのまま証拠に');
  EV('evBoycott',  '審議拒否',               '【速報】プラカードを掲げて退席、審議は空転 世論は冷ややか');
  EV('evSpat',     '共闘の内輪もめ',         '【速報】野党党首同士、SNSで応酬');
  EV('evNitpick',  '揚げ足取り',             '【速報】本日の追及は漢字の読み間違いのみ');
  EV('evNoPlan',   '対案なき批判',           '【速報】「反対」の唱和で委員会が終了');
  EV('evLateNotice','質問通告の遅れ',        '【速報】通告は深夜、官僚の待機が報道される');
  EV('evScoop',  '週刊誌砲',                 '【速報】週刊誌砲、今週は支持率リード側を直撃');
  EV('evScoopMiss','週刊誌砲は誤報だった',   '【速報】先週の記事は誤報と判明 撃たれた側に同情票');
  EV('evDisaster', '大災害の発生',           '【速報】大規模な災害が発生 対応に追われる');
  EV('evEconomy',  '景気の追い風',           '【速報】景気指標が改善 政権の手柄とは限らないが数字は味方');
  for (const k in ART) {
    if (defs[k]) { defs[k].glyph = ART[k][0]; defs[k].artFrom = ART[k][1]; defs[k].artTo = ART[k][2]; }
  }
  return defs;
}

const DECK_RECIPE = {
  C: { poll: 3, speech: 3, policy: 3, rebuttal: 1, media: 2, pledge: 2, negative: 2, scandal: 2 },
  R: { dissolve: 1, reshuffle: 2, unityChk: 2, bill: 2, answer: 2, budget: 1, divide: 2 },
  O: { noconf: 2, pursue: 2, witness: 2, scandalP: 2, unite: 2, adjust: 1, counter: 1, debate: 1 },
};
// the opposition carries one 政策アピール less, to make room for the second 不信任案
const COMMON_OVERRIDE = { O: { policy: 2 } };
function expand(recipe, override) {
  const out = [];
  for (const src of [Object.assign({}, DECK_RECIPE.C, override), recipe]) {
    for (const k in src) for (let i = 0; i < src[k]; i++) out.push(k);
  }
  return out;
}
function buildDeckIds(playerId) {
  const deck=expand(DECK_RECIPE[playerId],COMMON_OVERRIDE[playerId]);
  const pairs=[['speech','schedule'],['negative','roundtable']].concat(playerId==='R'?
    [['reshuffle','memorandum'],['unityChk','rollcall']]:[['policy','relay'],['pursue','transcript']]);
  for(const [oldCard,newCard] of pairs)deck[deck.lastIndexOf(oldCard)]=newCard;
  return deck;
}
function buildEventIds() {
  return ['evGaffe','evSlush','evNoMemory','evFaction','evRambling','evTax',
    'evBoomerang','evBoycott','evSpat','evNitpick','evNoPlan','evLateNotice',
    'evScoop','evScoopMiss','evDisaster','evEconomy'];
}

const exported = { buildCards: buildCards, buildDeckIds: buildDeckIds, buildEventIds: buildEventIds };
if (typeof module !== 'undefined' && module.exports) module.exports = exported;
global.SeikyokuCards = exported;

})(typeof window !== 'undefined' ? window : globalThis);
