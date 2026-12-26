'use strict';
/*
 * Seikyoku rules pack — cards-v0.2 + events v0.1 (2026-12-24) converted
 * to the card-battle-engine's form (2026-12-25). Declarations + hooks +
 * named handlers only; no engine changes.
 *
 * Design notes:
 * - Asymmetric win paths (C案): the ruling party (R) wins by surviving
 *   the session or by an election; the opposition (O) wins by collapsing
 *   R's support or by a no-confidence vote. Support 0 loses for either.
 *   Stability (政情安定度) at 0 is a coup: both lose.
 * - The session does not simply run out: after round 12 a term-end
 *   election is held, with the same seat formula. A no-confidence motion
 *   still pending at that point extends the session until it is voted on.
 * - The no-confidence vote is a forecast vote (予告採決): O submits, R
 *   gets one response turn (shaken reductions capped at 2 in total),
 *   then the vote resolves at the end of R's turn. Passage needs
 *   unity + shaken >= 6. On passage the game waits for R's final choice
 *   (resign / dissolve) — the driver (UI or sim) must call
 *   applyFinalChoice() before play continues, the same way megabank's
 *   target picking is driver-side.
 * - Dissolution is a forecast election (予告選挙): declared by R,
 *   resolved at the end of O's next turn, never before round 4.
 *   Seats = 56 + (supportR - supportO) * 2, clamped to 32..68 (the ruling
 *   party keeps its majority unless it trails by 3 or more). A dissolution
 *   forced by a lost no-confidence vote faces a headwind: 44 instead of 56.
 * - Events are the engine's environment deck, fired once per round.
 */
(function (global) {

const Floor=typeof module!=='undefined' && module.exports?require('./floor'):global.SeikyokuFloor;
const CONFIG = { rounds: 12, supportInit: 20, stabilityInit: 10, unityInit: 1, voteLine: 6, electionMinRound: 4, seatBase: 56, voteSeatBase: 44, handFloor: 3 };

function player(game, id) { return game.playerById(id); }
function shared(game, id) { return game.state.shared.resources[id]; }
function setShared(game, id, v) { game.setResource(game.state.players[0], id, v); }
function addShared(game, id, d) { game.addResource(game.state.players[0], id, d); }

// Shaken moves go through here so the ministerial shield （大臣答弁） and
// the forecast-vote response cap apply everywhere, cards and events alike.
function addShaken(game, actor, amount) {
  if (amount > 0 && shared(game, 'shieldShk') >= 1) { setShared(game, 'shieldShk', 0); return; }
  if (amount < 0 && shared(game, 'pendingVote') >= 1 && actor && actor.id === 'R') {
    const room = Math.max(0, 2 - shared(game, 'voteCutUsed'));
    const cut = Math.min(room, -amount, shared(game, 'shaken'));
    addShared(game, 'voteCutUsed', cut);
    amount = -cut;
  }
  if (amount !== 0) addShared(game, 'shaken', amount);
}

function damageSupport(game, target, amount) {
  if (target.resources.shieldSup >= 1) {
    amount = Math.floor(amount / 2);
    game.setResource(target, 'shieldSup', 0);
  }
  if (amount > 0) game.addResource(target, 'support', -amount);
}

function seatsFor(supportR, supportO, base) {
  return Math.max(32, Math.min(68, base + (supportR - supportO) * 2));
}

// What the ruling party would get if the election were counted right now.
function electionSeats(game) {
  const base = shared(game, 'finalChoice') >= 1 ? CONFIG.voteSeatBase : CONFIG.seatBase;
  return seatsFor(player(game, 'R').resources.support, player(game, 'O').resources.support, base);
}

function resolveElection(game) {
  const seats = electionSeats(game);
  setShared(game, 'lastSeats', seats);
  setShared(game, 'pendingElection', 0);
  setShared(game, 'endVia', 1);
  setShared(game, 'result', seats >= 51 ? 1 : 2);
}

// pendingVote is cleared last: while it (or finalChoice) is set, the
// term-end election waits, so it cannot cut in before the vote is settled.
function resolveVote(game) {
  const total = shared(game, 'unity') + shared(game, 'shaken');
  const passed = total >= CONFIG.voteLine;
  game.state.log.push({ turn: game.state.turn, type: 'vote', passed: passed, total: total });
  if (passed) {
    setShared(game, 'finalChoice', 1); // driver must call applyFinalChoice
  } else {
    game.addResource(player(game, 'O'), 'support', -3);
  }
  setShared(game, 'pendingVote', 0);
}

// Called by the driver when a passed vote waits for the ruling party's
// last choice (1993-style: resign, or dissolve and face the election).
function applyFinalChoice(game, choice) {
  if (shared(game, 'finalChoice') < 1 || game.state.over) return false;
  game.state.log.push({ turn: game.state.turn, type: 'finalChoice', choice: choice });
  if (choice === 'dissolve') {
    resolveElection(game);
  } else {
    setShared(game, 'endVia', 2);
    setShared(game, 'result', 2);
  }
  setShared(game, 'finalChoice', 0);
  game.checkWin();
  return true;
}

function resolveEvent(game, id) {
  const R = player(game, 'R'), O = player(game, 'O');
  const cur = game.currentPlayer();
  switch (id) {
    case 'evGaffe': game.addResource(R, 'support', -2); addShaken(game, cur, 1); break;
    case 'evSlush': game.addResource(R, 'support', -2); addShared(game, 'stability', -1); break;
    case 'evNoMemory': addShaken(game, cur, 1); addShared(game, 'stability', -1); break;
    case 'evFaction': addShaken(game, cur, 1); break;
    case 'evRambling': game.addResource(R, 'support', -1); addShaken(game, cur, 1); break;
    case 'evTax': game.addResource(R, 'support', -2); break;
    case 'evBoomerang': game.addResource(O, 'support', -2); break;
    case 'evBoycott': game.addResource(O, 'support', -2); break;
    case 'evSpat': addShared(game, 'unity', -1); game.addResource(O, 'support', -1); break;
    case 'evNitpick': game.addResource(O, 'support', -1); game.addResource(R, 'support', 1); break;
    case 'evNoPlan': game.addResource(O, 'support', -2); break;
    case 'evLateNotice': game.addResource(O, 'support', -1); addShared(game, 'stability', -1); break;
    case 'evScoop': {
      const t = R.resources.support >= O.resources.support ? R : O;
      game.addResource(t, 'support', -3); addShared(game, 'stability', -1); break;
    }
    case 'evScoopMiss': {
      const t = R.resources.support <= O.resources.support ? R : O;
      game.addResource(t, 'support', 2); break;
    }
    case 'evDisaster': addShared(game, 'stability', -2); game.addResource(R, 'support', -1); break;
    case 'evEconomy': game.addResource(R, 'support', 2); break;
  }
}

function buildRules(deckFor, eventIds) {
  return {
    config: CONFIG,
    resources: [
      { id: 'support', scope: 'player', initial: CONFIG.supportInit, min: 0, max: 20 },
      { id: 'energy', scope: 'player', initial: 0, min: 0, max: 99 },
      { id: 'shieldSup', scope: 'player', initial: 0, min: 0, max: 1 },
      { id: 'pledgeDue', scope: 'player', initial: 0, min: 0, max: 1 },
      { id: 'stability', scope: 'shared', initial: CONFIG.stabilityInit, min: 0, max: 10 },
      { id: 'shaken', scope: 'shared', initial: 0, min: 0, max: 99 },
      { id: 'unity', scope: 'shared', initial: CONFIG.unityInit, min: 0, max: 4 },
      { id: 'shieldShk', scope: 'shared', initial: 0, min: 0, max: 1 },
      { id: 'pendingVote', scope: 'shared', initial: 0, min: 0, max: 1 },
      { id: 'voteFiled', scope: 'shared', initial: 0, min: 0, max: 1 },
      { id: 'voteCutUsed', scope: 'shared', initial: 0, min: 0, max: 2 },
      { id: 'pendingElection', scope: 'shared', initial: 0, min: 0, max: 1 },
      { id: 'finalChoice', scope: 'shared', initial: 0, min: 0, max: 1 },
      { id: 'result', scope: 'shared', initial: 0, min: 0, max: 2 },
      { id: 'endVia', scope: 'shared', initial: 0, min: 0, max: 3 },
      { id: 'lastSeats', scope: 'shared', initial: 0, min: 0, max: 100 },
      { id: 'mainTurns', scope: 'shared', initial: 0, min: 0, max: 999 },
    ],
    playerZones: ['deck', 'hand', 'discard'],
    environmentZones: ['deck', 'discard'],
    environmentDeck: eventIds,
    phases: [
      { id: 'event', actor: 'environment', oncePerRound: true },
      { id: 'main', actor: 'current' },
    ],
    initialHand: 5,
    deckFor: deckFor,
    reactions: [],
    handlers: {
      floorCard(game,ctx,e) {
        const a=ctx.actor, s=game.state.shared.resources;
        const fx=Floor.plan(e.floorId,a.resources,game.opponentsOf(a)[0].resources,s);
        if(fx.shaken)addShaken(game,a,fx.shaken);
        for(const k of ['support','pledgeDue','shieldSup','stability','unity','shieldShk'])if(fx[k])game.addResource(a,k,fx[k]);
        if(fx.combo)game.state.log.push({turn:game.state.turn,type:'floor.combo',player:a.id,card:e.floorId,detail:fx.combo});
      },
      addShaken: function (game, ctx, effect) { addShaken(game, ctx.actor, effect.amount || 0); },
      damageSupport: function (game, ctx, effect) {
        const targets = game.opponentsOf(ctx.actor);
        if (targets.length) damageSupport(game, targets[0], effect.amount || 0);
      },
      poll: function (game, ctx) {
        game.drawCards(ctx.actor, 1);
        const opp = game.opponentsOf(ctx.actor)[0];
        if (opp && ctx.actor.resources.support > opp.resources.support) game.addResource(ctx.actor, 'support', 1);
      },
      debate: function (game, ctx) {
        const opp = game.opponentsOf(ctx.actor)[0];
        const behind = opp && ctx.actor.resources.support < opp.resources.support;
        game.addResource(ctx.actor, 'support', behind ? 4 : 2);
      },
      declareElection: function (game) { setShared(game, 'pendingElection', 1); addShared(game, 'stability', -2); },
      submitVote: function (game, ctx) {
        setShared(game, 'pendingVote', 1); setShared(game, 'voteCutUsed', 0); setShared(game, 'voteFiled', 1);
        // one motion per session: the other copies leave the game
        ['deck', 'hand', 'discard'].forEach(function (z) {
          ctx.actor.zones[z] = ctx.actor.zones[z].filter(function (c) { return c.defId !== 'noconf'; });
        });
      },
      resolveEvent: function (game, ctx, effect) { resolveEvent(game, effect.event); },
    },
    hooks: {
      onPhaseEnter: function (game, phase) {
        if (phase.id !== 'main' || game.state.over) return;
        const p = game.currentPlayer();
        // pledge payback comes due at the start of the owner's turn
        if (p.resources.pledgeDue >= 1) {
          game.setResource(p, 'pledgeDue', 0);
          game.addResource(p, 'support', -1);
        }
        game.setResource(p, 'energy', Math.min(10, game.state.turn + 1));
        // draw 1 per turn (more, up to handFloor cards, when the hand is thin),
        // except the very first turn of the game
        if (shared(game, 'mainTurns') > 0) game.drawCards(p, Math.max(1, CONFIG.handFloor - p.zones.hand.length));
        addShared(game, 'mainTurns', 1);
      },
      onTurnEnd: function (game, endingPlayer) {
        if (game.state.over) return;
        if (endingPlayer.id === 'R' && shared(game, 'pendingVote') >= 1) resolveVote(game);
        if (game.state.over) return;
        if (endingPlayer.id === 'O' && shared(game, 'pendingElection') >= 1
            && game.state.turn >= CONFIG.electionMinRound && shared(game, 'finalChoice') < 1) {
          resolveElection(game);
        }
      },
      onDeckEmpty: function (game, p) {
        // reshuffle the discard pile back into the deck
        const disc = p.zones.discard.splice(0);
        for (let i = disc.length - 1; i > 0; i--) {
          const j = Math.floor(game.rng() * (i + 1));
          const t = disc[i]; disc[i] = disc[j]; disc[j] = t;
        }
        p.zones.deck.push.apply(p.zones.deck, disc);
      },
    },
    winConditions: [
      {
        id: 'seikyoku-judge',
        check: function (state) {
          const s = state.shared.resources;
          if (s.stability <= 0) return { winner: 'all-lose' };
          if (s.result === 1) return { winner: 'R' };
          if (s.result === 2) return { winner: 'O' };
          const R = state.players.find(function (p) { return p.id === 'R'; });
          const O = state.players.find(function (p) { return p.id === 'O'; });
          if (R.resources.support <= 0) return { winner: 'O' };
          if (O.resources.support <= 0) return { winner: 'R' };
          if (state.turn > CONFIG.rounds && s.pendingVote < 1 && s.finalChoice < 1) {
            // term-end election (任期満了), same seat formula as a dissolution
            s.lastSeats = seatsFor(R.resources.support, O.resources.support, CONFIG.seatBase);
            s.endVia = 3;
            return { winner: s.lastSeats >= 51 ? 'R' : 'O' };
          }
          return null;
        },
      },
    ],
  };
}

const exported = {
  buildRules: buildRules, CONFIG: CONFIG,
  applyFinalChoice: applyFinalChoice, electionSeats: electionSeats,
};
if (typeof module !== 'undefined' && module.exports) module.exports = exported;
global.SeikyokuRules = exported;

})(typeof window !== 'undefined' ? window : globalThis);
