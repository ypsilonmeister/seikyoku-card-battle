'use strict';
/*
 * Balance measurement: both seats use the engine CPU profiles plus a
 * game-side policy for the two special cards (dissolve / noconf) and
 * for the ruling party's final choice after a passed vote.
 *   node sim.js [games]
 */
const Engine = require('./engine/engine.js');
const Cpu = require('./engine/cpu.js');
const Cards = require('./cards.js');
const Rules = require('./rules.js');

function findPlayable(game, p, defId) {
  return p.zones.hand.find(function (c) {
    return c.defId === defId && game.canPlay(p, c).ok;
  });
}

function cpuTurn(game) {
  const p = game.currentPlayer();
  const s = game.state.shared.resources;
  // special-card policy (game-side, per DESIGN.md 方針2)
  if (p.id === 'R') {
    const d = findPlayable(game, p, 'dissolve');
    const diff = p.resources.support - game.playerById('O').resources.support;
    if (d && game.state.turn >= Rules.CONFIG.electionMinRound && diff >= 2 && s.pendingElection < 1) {
      game.playCard(p.id, d.uid);
    }
  } else {
    const n = findPlayable(game, p, 'noconf');
    if (n && s.unity + s.shaken >= Rules.CONFIG.voteLine && s.pendingVote < 1) {
      game.playCard(p.id, n.uid);
    }
  }
  let guard = 0;
  while (!game.state.over && guard++ < 12) {
    const pick = Cpu.choosePlay(game, p.id, Rules.cpuProfiles[p.id]);
    if (!pick) break;
    if (pick.defId === 'dissolve' || pick.defId === 'noconf') break; // specials are policy-only
    game.playCard(p.id, pick.uid);
  }
}

function classify(game) {
  const st = game.state, s = st.shared.resources;
  if (st.winner === 'all-lose') return 'クーデター（両者敗北）';
  if (s.endVia === 1) return '選挙（' + s.lastSeats + '議席）';
  if (s.endVia === 2) return '不信任可決→総辞職';
  const R = game.playerById('R'), O = game.playerById('O');
  if (R.resources.support <= 0 || O.resources.support <= 0) return '支持率0';
  return '会期末の守り切り';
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
    if (game.state.shared.resources.finalChoice >= 1) {
      Rules.applyFinalChoice(game, Rules.electionSeats(game) >= 51 ? 'dissolve' : 'resign');
      continue;
    }
    cpuTurn(game);
    if (game.state.over) break;
    game.advancePhase(); // main -> next turn's event phase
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
