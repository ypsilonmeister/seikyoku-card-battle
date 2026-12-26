'use strict';
// Presentation only. The engine decides the winner and records when the verdict was reached.
(function (global) {
function roundLabel(game, sessionRounds) {
  const st = game.state;
  if (!st.over) return st.turn <= sessionRounds ? '第' + st.turn + 'ラウンド' : '会期延長（第' + st.turn + 'ラウンド）';
  // endTurn can move the turn counter forward AFTER resolving an election.
  const end = st.log.find(e => e.type === 'end');
  const round = end.turn;
  if (round <= sessionRounds) return '第' + round + 'ラウンド';
  // Ordinary expiry is checked before round 13's event phase even starts.
  return st.log.some(e => e.type === 'phase' && e.turn === round)
    ? '会期延長（第' + round + 'ラウンド）' : '会期末';
}

function electionScore(game) {
  const ruling = game.state.shared.resources.lastSeats;
  return '与党' + ruling + '・野党' + (100 - ruling) + '議席'
    + (ruling === 50 ? '、与党は過半数に届かず' : '');
}

const api = { roundLabel: roundLabel, electionScore: electionScore };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
global.SeikyokuResults = api;
})(typeof window !== 'undefined' ? window : globalThis);
