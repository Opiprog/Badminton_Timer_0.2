import assert from "node:assert/strict";
import { TimerEngine } from "../timer-engine.js";

function testDefaults() {
  const timer = new TimerEngine();
  assert.equal(timer.settings.totalGames, 20);
  assert.equal(timer.settings.gameSeconds, 210);
  assert.equal(timer.settings.changeoverSeconds, 60);
}

function testProgression() {
  const timer = new TimerEngine({ totalGames: 2, gameSeconds: 3, changeoverSeconds: 1 });
  assert.deepEqual(timer.startOrResume(1000), [{ type: "game-start", game: 1 }]);
  let events = timer.tick(4000);
  assert(events.some((event) => event.type === "game-end" && event.game === 1));
  assert.equal(timer.phase, "changeover");
  events = timer.tick(5000);
  assert(events.some((event) => event.type === "game-start" && event.game === 2));
  assert.equal(timer.currentGame, 2);
}

function testPauseResume() {
  const timer = new TimerEngine({ totalGames: 1, gameSeconds: 10, changeoverSeconds: 1 });
  timer.startOrResume(1000);
  timer.pause(4000);
  assert.equal(timer.remainingMs, 7000);
  timer.startOrResume(9000);
  assert.equal(timer.deadline, 16000);
}

function testCompletion() {
  const timer = new TimerEngine({ totalGames: 1, gameSeconds: 1, changeoverSeconds: 20 });
  timer.startOrResume(0);
  const events = timer.tick(1000);
  assert(events.some((event) => event.type === "session-complete"));
  assert.equal(timer.phase, "complete");
  assert.equal(timer.running, false);
}

function testZeroChangeover() {
  const timer = new TimerEngine({ totalGames: 2, gameSeconds: 2, changeoverSeconds: 0 });
  timer.startOrResume(0);
  const events = timer.tick(2000);
  assert(events.some((event) => event.type === "game-end"));
  assert(events.some((event) => event.type === "game-start" && event.game === 2));
  assert.equal(timer.phase, "game");
}

function testNavigationAndValidation() {
  const timer = new TimerEngine({ totalGames: 3, gameSeconds: 5, changeoverSeconds: 2 });
  timer.nextGame();
  assert.equal(timer.currentGame, 2);
  timer.previousGame();
  assert.equal(timer.currentGame, 1);
  assert.throws(() => timer.applySettings({ totalGames: 0, gameSeconds: 5, changeoverSeconds: 1 }));
}

for (const test of [testDefaults, testProgression, testPauseResume, testCompletion, testZeroChangeover, testNavigationAndValidation]) {
  test();
  console.log(`PASS ${test.name}`);
}
console.log("All timer-engine tests passed.");
