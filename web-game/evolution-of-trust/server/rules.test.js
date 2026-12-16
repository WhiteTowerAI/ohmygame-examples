import assert from "node:assert/strict";
import { test, simulateRoom } from "../ohmygame/testing.js";
import rules from "./rules.js";

test("hides pending move in playerView until both players lock in", () => {
  const room = simulateRoom(rules, { players: ["alice", "bob"], seed: 42 }).start();
  room.move("alice", "setRules", { roundsMode: "5", eventsOn: false });
  room.move("alice", "choose", { choice: "CHEAT" });

  const aliceView = room.view("alice");
  const bobView = room.view("bob");

  assert.equal(aliceView.lockedL, true);
  assert.equal(aliceView.myChoice, "CHEAT");
  assert.equal(bobView.lockedL, true);
  assert.equal(bobView.myChoice, null);
  assert.equal("pending" in bobView, false);

  // Alice cannot choose twice in the same round
  assert.throws(() => room.move("alice", "choose", { choice: "COOPERATE" }), /already locked/);

  // Bob locks in COOPERATE -> round 1 resolves (+3 for Alice, -1 for Bob)
  room.move("bob", "choose", { choice: "COOPERATE" });
  const after = room.view("bob");
  assert.equal(after.round, 2);
  assert.equal(after.scores.alice, 3);
  assert.equal(after.scores.bob, -1);
  assert.equal(after.lastReveal.mL, "CHEAT");
  assert.equal(after.lastReveal.mR, "COOPERATE");
});

test("completes 5-round match and declares highest scorer winner", () => {
  const room = simulateRoom(rules, { players: ["alice", "bob"], seed: 7 }).start();
  room.move("alice", "setRules", { roundsMode: "5", eventsOn: false });

  for (let r = 0; r < 5; r++) {
    room.move("alice", "choose", { choice: "CHEAT" });
    room.move("bob", "choose", { choice: "COOPERATE" });
  }

  assert.equal(room.state.phase, "finished");
  assert.deepEqual(room.state.winnerPlayerIds, ["alice"]);
});

test("3-player round-robin blocks spectator from interfering in active duel", () => {
  const room = simulateRoom(rules, { players: ["p1", "p2", "p3"], seed: 99 }).start();
  assert.throws(() => room.move("p3", "choose", { choice: "COOPERATE" }), /spectating/);
});
