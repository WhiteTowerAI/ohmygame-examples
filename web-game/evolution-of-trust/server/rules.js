import { defineGame } from "../ohmygame/define-game.js";

export const ROOM_EVENT_IDS = ["boom", "strict", "tempt", "noise", "shield"];

function calcPayoffs(eventIds) {
  const p = { P: 0, S: -1, R: 2, T: 3 };
  for (const eid of eventIds || []) {
    if (eid === "boom") p.R += 1;
    if (eid === "strict") p.P -= 1;
    if (eid === "tempt") p.T += 1;
    if (eid === "shield") p.S += 1;
  }
  return p;
}

function pickTotalRounds(ctx, roundsMode, playerCount) {
  if (roundsMode === "5") return 5;
  if (roundsMode === "7") return 7;
  return playerCount > 2
    ? 3 + Math.floor(ctx.random() * 3)
    : 5 + Math.floor(ctx.random() * 4);
}

function initFixture(G, ctx) {
  const pair = G.fixtures[G.fixtureIdx];
  if (!pair) {
    G.finished = true;
    return;
  }
  G.leftId = pair[0];
  G.rightId = pair[1];
  G.round = 1;
  G.totalRounds = pickTotalRounds(ctx, G.roundsMode, ctx.players.length);
  G.scoreL = 0;
  G.scoreR = 0;
  G.pending = {};
  G.eventDeck = ctx.shuffle(ROOM_EVENT_IDS);
  G.activeEvents = G.eventsOn ? [G.eventDeck[0]] : [];
  G.history = [];
  ctx.setCurrentPlayer?.(G.leftId);
}

function resolveMoveChoice(G, ctx, playerId, choice) {
  if (G.finished) throw new Error("Match has already finished.");
  if (choice !== "COOPERATE" && choice !== "CHEAT") {
    throw new Error("Choice must be COOPERATE or CHEAT.");
  }
  if (playerId !== G.leftId && playerId !== G.rightId) {
    throw new Error("You are spectating this fixture.");
  }
  if (G.pending[playerId]) {
    throw new Error("You have already locked in your move for this round.");
  }

  G.pending[playerId] = choice;
  const otherId = playerId === G.leftId ? G.rightId : G.leftId;

  if (!G.pending[otherId]) {
    ctx.setCurrentPlayer(otherId);
    return;
  }

  let mL = G.pending[G.leftId];
  let mR = G.pending[G.rightId];
  const noiseRate = G.activeEvents.includes("noise") ? 0.15 : 0;
  let slipL = false;
  let slipR = false;

  if (noiseRate > 0 && ctx.random() < noiseRate) {
    mL = mL === "COOPERATE" ? "CHEAT" : "COOPERATE";
    slipL = true;
  }
  if (noiseRate > 0 && ctx.random() < noiseRate) {
    mR = mR === "COOPERATE" ? "CHEAT" : "COOPERATE";
    slipR = true;
  }

  const pay = calcPayoffs(G.activeEvents);
  let payL = 0;
  let payR = 0;
  let cellKey = "P";
  if (mL === "COOPERATE" && mR === "COOPERATE") {
    payL = pay.R;
    payR = pay.R;
    cellKey = "R";
  } else if (mL === "CHEAT" && mR === "COOPERATE") {
    payL = pay.T;
    payR = pay.S;
    cellKey = "T";
  } else if (mL === "COOPERATE" && mR === "CHEAT") {
    payL = pay.S;
    payR = pay.T;
    cellKey = "S";
  } else {
    payL = pay.P;
    payR = pay.P;
    cellKey = "P";
  }

  G.scoreL += payL;
  G.scoreR += payR;
  G.scores[G.leftId] = (G.scores[G.leftId] || 0) + payL;
  G.scores[G.rightId] = (G.scores[G.rightId] || 0) + payR;

  if (mL === "COOPERATE") G.coops[G.leftId] = (G.coops[G.leftId] || 0) + 1;
  else G.cheats[G.leftId] = (G.cheats[G.leftId] || 0) + 1;

  if (mR === "COOPERATE") G.coops[G.rightId] = (G.coops[G.rightId] || 0) + 1;
  else G.cheats[G.rightId] = (G.cheats[G.rightId] || 0) + 1;

  G.revealSeq += 1;
  G.lastReveal = {
    seq: G.revealSeq,
    fixtureIdx: G.fixtureIdx,
    round: G.round,
    leftId: G.leftId,
    rightId: G.rightId,
    mL,
    mR,
    payL,
    payR,
    slipL,
    slipR,
    cellKey,
  };

  G.history.push({
    r: G.round,
    mL,
    mR,
    payL,
    payR,
    slipL,
    slipR,
  });

  G.pending = {};

  if (G.round >= G.totalRounds) {
    G.fixtureResults.push({
      leftId: G.leftId,
      rightId: G.rightId,
      scoreL: G.scoreL,
      scoreR: G.scoreR,
    });
    G.fixtureIdx += 1;
    if (G.fixtureIdx >= G.fixtures.length) {
      G.finished = true;
      ctx.setCurrentPlayer(G.leftId);
    } else {
      initFixture(G, ctx);
    }
  } else {
    G.round += 1;
    if (G.eventsOn && G.round % 2 === 1) {
      const nextEid = G.eventDeck[(G.round >> 1) % G.eventDeck.length];
      if (nextEid && !G.activeEvents.includes(nextEid)) {
        G.activeEvents.push(nextEid);
        if (G.activeEvents.length > 3) G.activeEvents.shift();
      }
    }
    ctx.setCurrentPlayer(G.leftId);
  }
}

export default defineGame({
  players: { min: 2, max: 4 },
  turnSeconds: 60,

  setup(ctx, previous) {
    const roundsMode = previous?.roundsMode || "mystery";
    const eventsOn = previous?.eventsOn !== undefined ? previous.eventsOn : true;
    const hats = {};
    const scores = {};
    const coops = {};
    const cheats = {};

    ctx.players.forEach((pid, idx) => {
      hats[pid] =
        typeof previous?.hats?.[pid] === "number"
          ? previous.hats[pid]
          : idx % 8;
      scores[pid] = 0;
      coops[pid] = 0;
      cheats[pid] = 0;
    });

    const fixtures = [];
    for (let i = 0; i < ctx.players.length; i++) {
      for (let j = i + 1; j < ctx.players.length; j++) {
        fixtures.push([ctx.players[i], ctx.players[j]]);
      }
    }

    const pair0 = fixtures[0] || [ctx.players[0], ctx.players[1]];
    const eventDeck = ctx.shuffle(ROOM_EVENT_IDS);

    return {
      roundsMode,
      eventsOn,
      hats,
      scores,
      coops,
      cheats,
      fixtures,
      fixtureIdx: 0,
      fixtureResults: [],
      leftId: pair0[0],
      rightId: pair0[1],
      round: 1,
      totalRounds: pickTotalRounds(ctx, roundsMode, ctx.players.length),
      scoreL: 0,
      scoreR: 0,
      pending: {},
      eventDeck,
      activeEvents: eventsOn ? [eventDeck[0]] : [],
      revealSeq: 0,
      lastReveal: null,
      history: [],
      finished: false,
    };
  },

  moves: {
    choose: {
      by: "any",
      run(G, ctx, { choice }) {
        resolveMoveChoice(G, ctx, ctx.playerId, choice);
      },
    },
    setHat: {
      by: "any",
      run(G, ctx, { hatIdx }) {
        const idx = Number(hatIdx);
        if (!Number.isInteger(idx) || idx < 0 || idx > 7) {
          throw new Error("Invalid hat index.");
        }
        G.hats[ctx.playerId] = idx;
        const waiting = !G.pending[G.leftId] ? G.leftId : G.rightId;
        ctx.setCurrentPlayer(waiting);
      },
    },
    setRules: {
      by: "owner",
      run(G, ctx, { roundsMode, eventsOn }) {
        if (roundsMode === "mystery" || roundsMode === "5" || roundsMode === "7") {
          G.roundsMode = roundsMode;
          if (G.fixtureIdx === 0 && G.round === 1 && Object.keys(G.pending).length === 0) {
            G.totalRounds = pickTotalRounds(ctx, roundsMode, ctx.players.length);
          }
        }
        if (typeof eventsOn === "boolean") {
          G.eventsOn = eventsOn;
          if (G.fixtureIdx === 0 && G.round === 1 && Object.keys(G.pending).length === 0) {
            G.activeEvents = eventsOn ? [G.eventDeck[0]] : [];
          }
        }
        const waiting = !G.pending[G.leftId] ? G.leftId : G.rightId;
        ctx.setCurrentPlayer(waiting);
      },
    },
  },

  timeout(G, ctx) {
    if (G.finished) return;
    if (!G.pending[G.leftId]) {
      resolveMoveChoice(G, ctx, G.leftId, "COOPERATE");
    } else if (!G.pending[G.rightId]) {
      resolveMoveChoice(G, ctx, G.rightId, "COOPERATE");
    }
  },

  playerView(G, _ctx, playerId) {
    const mystery = G.roundsMode === "mystery";
    return {
      roundsMode: G.roundsMode,
      eventsOn: G.eventsOn,
      hats: G.hats,
      scores: G.scores,
      coops: G.coops,
      cheats: G.cheats,
      fixtures: G.fixtures,
      fixtureIdx: G.fixtureIdx,
      fixtureResults: G.fixtureResults,
      leftId: G.leftId,
      rightId: G.rightId,
      round: G.round,
      totalRounds: mystery && !G.finished ? null : G.totalRounds,
      mystery,
      scoreL: G.scoreL,
      scoreR: G.scoreR,
      lockedL: Boolean(G.pending[G.leftId]),
      lockedR: Boolean(G.pending[G.rightId]),
      myChoice: playerId && G.pending[playerId] ? G.pending[playerId] : null,
      activeEvents: G.activeEvents,
      revealSeq: G.revealSeq,
      lastReveal: G.lastReveal,
      history: G.history,
      finished: G.finished,
    };
  },

  endIf(G, ctx) {
    if (!G.finished) return undefined;
    let best = -Infinity;
    for (const pid of ctx.players) {
      const s = G.scores[pid] ?? 0;
      if (s > best) best = s;
    }
    const winners = ctx.players.filter((pid) => (G.scores[pid] ?? 0) === best);
    if (winners.length === ctx.players.length) {
      return { winners: [], draw: true };
    }
    return { winners };
  },
});
