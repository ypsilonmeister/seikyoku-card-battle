'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { roundLabel, electionScore } = require('./results.js');
const { playOne } = require('./sim.js');

function finished(currentTurn, lastPlayedRound, endRound) {
  return { state: { over: true, turn: currentTurn, log: [
    { type: 'phase', turn: lastPlayedRound }, { type: 'end', turn: endRound },
  ] } };
}
test('the election is reported in the round in which it was counted', () => {
  assert.equal(roundLabel(finished(9, 8, 8), 12), '第8ラウンド');
  assert.equal(roundLabel(finished(13, 12, 12), 12), '第12ラウンド');
});
test('normal term expiry is not an extra round; a played extension really is', () => {
  assert.equal(roundLabel(finished(13, 12, 13), 12), '会期末');
  assert.equal(roundLabel(finished(13, 13, 13), 12), '会期延長（第13ラウンド）');
});
test('live rounds use the current counter', () => {
  assert.equal(roundLabel({ state: { over: false, turn: 4 } }, 12), '第4ラウンド');
  assert.equal(roundLabel({ state: { over: false, turn: 13 } }, 12), '会期延長（第13ラウンド）');
});
test('election totals identify both parties and explain a tied seat count', () => {
  const display = seats => electionScore({ state: { shared: { resources: { lastSeats: seats } } } });
  assert.equal(display(62), '与党62・野党38議席');
  assert.equal(display(48), '与党48・野党52議席');
  assert.equal(display(50), '与党50・野党50議席、与党は過半数に届かず');
});
test('the simulator labels the opposition win with the same seat split', () => {
  // Same 48–52 outcome, naturally reached by the new 30-card deck.
  const result = playOne(1017);
  assert.equal(result.winner, 'O');
  assert.equal(result.how, '選挙（与党48・野党52議席）');
});
