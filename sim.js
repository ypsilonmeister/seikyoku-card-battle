'use strict';
/*
 * Balance measurement: both seats use the same CPU as the screen (ai.js),
 * with the same turn order for the ruling party's final choice.
 *   node sim.js [games]
 */
const Engine = require('./engine/engine.js');
const Cards = require('./cards.js');
const Rules = require('./rules.js');
const Ai = require('./ai.js');
const Results = require('./results.js');

function classify(game) {
  const st = game.state, s = st.shared.resources;
  if (st.winner === 'all-lose') return 'クーデター（両者敗北）';
  if (s.endVia === 1) return '選挙（' + Results.electionScore(game) + '）';
  if (s.endVia === 2) return '不信任可決→総辞職';
  if (s.endVia === 3) return '任期満了の総選挙';
  const R = game.playerById('R'), O = game.playerById('O');
  if (R.resources.support <= 0 || O.resources.support <= 0) return '支持率0';
  return '不明';
}

function playOne(seed) {
  const game = Engine.createGame({
    rules: Rules.buildRules(Cards.buildDeckIds, Cards.buildEventIds()),
    cardDefs: Cards.buildCards(),
    players: [{ id: 'R', name: '与党' }, { id: 'O', name: '野党' }],
    seed: seed,
  });
  game.start();
  game.advancePhase(); // event -> main
  let steps = 0;
  while (!game.state.over && steps++ < 500) {
    Ai.cpuTurn(game);
    if (game.state.over) break;
    game.advancePhase(); // main -> next turn's event phase
    // 対戦画面と同じく、可決直後（次の手番の main に入る前）に最後の選択をする
    if (!game.state.over && game.state.shared.resources.finalChoice >= 1) Ai.cpuFinalChoice(game);
    if (game.state.over) break;
    game.advancePhase(); // event -> main
  }
  return { winner: game.state.winner, how: classify(game), steps: steps };
}

function measure(games) {
  const tally = {};
  let unfinished = 0;
  for (let i = 0; i < games; i++) {
    const r = playOne(1000 + i);
    if (!r.winner) { unfinished++; continue; }
    const key = r.winner + '|' + r.how;
    tally[key] = (tally[key] || 0) + 1;
  }
  return { tally: tally, unfinished: unfinished };
}

if (require.main === module) {
  const games = Number(process.argv[2]) || 300;
  const r = measure(games);
  console.log('CPU対戦 ' + games + '回 / 未決着:', r.unfinished);
  Object.keys(r.tally).sort().forEach(function (k) { console.log(r.tally[k], k); });
}

module.exports = { playOne: playOne, measure: measure };
