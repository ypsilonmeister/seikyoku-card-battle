'use strict';
/*
 * 対戦画面の操作確認（依存なし）。index.html のスクリプトを代替 DOM で読み込み、
 * 陣営選択・手札・ターン終了・最終選択を押して終局まで進める。
 *   node ui-smoke.js [games]
 * 代替 DOM は、画面に無い id やセレクタには null を返す（実ブラウザと同じ）。
 * 見た目（レイアウト）は確認しない。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const html = read('index.html');
const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const staticIds = new Set([...html.slice(0, html.indexOf('<script')).matchAll(/ id="([^"]+)"/g)].map(m => m[1]));

function element() {
  return { style: {}, dataset: {}, classList: { add() {}, remove() {}, contains: () => false },
    textContent: '', innerHTML: '', className: '', disabled: false, offsetWidth: 0, open: false,
    appendChild() {}, remove() {}, setAttribute() {}, showModal() { this.open = true; }, close() { this.open = false; } };
}

function play(side, seed) {
  const els = new Map();
  const get = key => els.get(key) || els.set(key, element()).get(key);
  // ids that render() creates through innerHTML exist only after they are written
  const rendered = id => [...els.values()].some(e => e.innerHTML.includes(' id="' + id + '"'));
  let cards = [];
  const document = {
    documentElement: element(),
    createElement: element,
    getElementById: id => (staticIds.has(id) || rendered(id) ? get(id) : null),
    querySelector: sel => {
      const m = /^#(stage) \.(head|latest)$/.exec(sel);
      return m ? get(sel) : null;
    },
    querySelectorAll: sel => {
      if (sel !== '#my-hand .card') throw new Error('unknown selector: ' + sel);
      const me = get('panel-me').innerHTML;
      cards = [...me.matchAll(/<button type="button" class="(card[^"]*)" data-uid="([^"]+)"/g)].map(m => {
        const classes = m[1].split(' ');
        return { dataset: { uid: m[2] }, classList: { contains: c => classes.includes(c) } };
      });
      return cards;
    },
  };
  const timers = [];
  let s = seed;
  const context = {
    console, document, location: { reload() {} },
    localStorage: { getItem: () => 'off', setItem() {} },
    setTimeout: (fn, ms) => { if (ms < 2000) timers.push(fn); },
  };
  context.window = context;
  vm.createContext(context);
  context.__random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  vm.runInContext('Math.random = __random', context);
  for (const f of ['engine/engine.js', 'cards.js', 'floor.js','rules.js', 'ai.js', 'results.js', 'moments.js', 'preview.js', 'engine/readout.js', 'engine/feedback.js','engine/moment.js']) vm.runInContext(read(f), context);
  vm.runInContext(script, context);
  const flush = () => { while (timers.length) timers.shift()(); };
  const $ = id => document.getElementById(id);

  $('pick-' + side).onclick();
  flush();
  for (let step = 0; step < 100; step++) {
    if ($('result-modal').open) return $('result-title').textContent;
    if ($('final-choice').style.display === 'flex') {
      $(step % 2 ? 'fc-resign' : 'fc-dissolve').onclick();
      continue;
    }
    for (let k = 0; k < 8 && !$('result-modal').open; k++) {
      const card = cards.find(c => !c.classList.contains('unplayable'));
      if (!card) break;
      card.onclick();
      if (!$('card-modal').open || $('card-commit').disabled) throw new Error('legal card preview did not open');
      $('card-commit').onclick();
    }
    if ($('result-modal').open) continue;
    if ($('end-turn').disabled) throw new Error('stuck: end-turn is disabled');
    $('end-turn').onclick();
    flush();
  }
  throw new Error('game did not finish');
}

const games = Number(process.argv[2] || 100);
let failed = 0;
for (const side of ['R', 'O']) {
  for (let i = 1; i <= games; i++) {
    try { play(side, i * 7919); } catch (e) {
      if (++failed <= 3) console.log(side + ' seed ' + i + ': ' + e.message);
    }
  }
}
console.log('画面操作: ' + games * 2 + ' 局 / 失敗 ' + failed);
process.exitCode = failed ? 1 : 0;
