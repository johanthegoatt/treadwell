"use strict";
const test = require("node:test");
const assert = require("node:assert");
const T = require("../src/core.js");

test("the rises divide the total height into equal whole steps", () => {
  // 2600mm floor-to-floor, wanting ~190mm steps -> 14 risers of 185.7mm.
  const p = T.plan({ totalRise: 2600, going: 230, preferredRise: 190 });
  assert.strictEqual(p.risers, 14);
  assert.strictEqual(p.goings, 13);
  assert.strictEqual(p.rise, 185.7);
  assert.strictEqual(T.round(p.rise * p.risers, 0), 2600); // rises add back to the height
});

test("goings are always one fewer than risers", () => {
  for (const h of [2400, 2600, 2800, 3000]) {
    const p = T.plan({ totalRise: h, going: 225 });
    assert.strictEqual(p.goings, p.risers - 1);
  }
});

test("pitch is the angle of rise over going", () => {
  assert.strictEqual(T.pitch(200, 200), 45);
  assert.strictEqual(T.pitch(180, 250), 35.8);
});

test("a sensible home stair passes every Part K check", () => {
  const p = T.plan({ totalRise: 2600, going: 240, preferredRise: 190 });
  assert.ok(p.ok);
  assert.ok(p.checks.every((c) => c.pass));
});

test("too shallow a going makes the stair too steep and fails", () => {
  const p = T.plan({ totalRise: 2600, going: 180, preferredRise: 190 });
  const pitchCheck = p.checks.find((c) => c.id === "pitch");
  const goingCheck = p.checks.find((c) => c.id === "going");
  assert.strictEqual(goingCheck.pass, false); // under 220mm
  assert.ok(p.pitch > T.LIMITS.maxPitch);
  assert.strictEqual(pitchCheck.pass, false);
  assert.strictEqual(p.ok, false);
});

test("a rise over 220mm is rejected", () => {
  // A big height with few steps forces a tall rise.
  const p = T.plan({ totalRise: 3000, going: 250, preferredRise: 300 });
  const riseCheck = p.checks.find((c) => c.id === "rise");
  assert.ok(p.rise > T.LIMITS.maxRise);
  assert.strictEqual(riseCheck.pass, false);
});

test("the comfort rule flags a stair that is cramped or stretched", () => {
  const good = T.plan({ totalRise: 2600, going: 240, preferredRise: 190 });
  const comfort = good.checks.find((c) => c.id === "comfort");
  assert.ok(good.comfort >= T.LIMITS.comfortLow && good.comfort <= T.LIMITS.comfortHigh);
  assert.strictEqual(comfort.pass, true);
});

test("more than 16 risers in one flight asks for a landing", () => {
  const p = T.plan({ totalRise: 3400, going: 225, preferredRise: 190 });
  const flight = p.checks.find((c) => c.id === "flight");
  assert.ok(p.risers > T.LIMITS.maxRisersPerFlight);
  assert.strictEqual(flight.pass, false);
});

test("total run is the goings times the going depth", () => {
  const p = T.plan({ totalRise: 2600, going: 230, preferredRise: 190 });
  assert.strictEqual(p.totalGoing, p.goings * p.going);
});

test("fitsRun flags a stair that is too long for the space", () => {
  const opts = { totalRise: 2600, going: 250, preferredRise: 190 };
  const tight = T.fitsRun(opts, 2500);
  assert.strictEqual(tight.fits, false);
  assert.ok(tight.over > 0);
  const roomy = T.fitsRun(opts, 5000);
  assert.strictEqual(roomy.fits, true);
  assert.ok(roomy.over < 0);
});

test("inches mode converts the limits and gives inch results", () => {
  // ~102in floor-to-floor, 9in going -> should still land on equal rises.
  const p = T.plan({ totalRise: 102.4, going: 9.5, preferredRise: 7.5, unit: "in" });
  assert.strictEqual(p.unit, "in");
  assert.ok(p.rise > 7 && p.rise < 8);
  assert.strictEqual(p.goings, p.risers - 1);
});

test("no height given asks for the rise rather than dividing by zero", () => {
  const p = T.plan({ going: 230 });
  assert.strictEqual(p.ok, false);
  assert.strictEqual(p.reason, "needRise");
});

test("a loft stair is allowed the reduced 1800mm headroom", () => {
  const normal = T.plan({ totalRise: 2600, going: 240 });
  const loft = T.plan({ totalRise: 2600, going: 240, loft: true });
  assert.strictEqual(normal.headroom, 2000);
  assert.strictEqual(loft.headroom, 1800);
});

// --- Handrail and guarding (Approved Document K sections 1 and 3) ---

test("a flight up to 1000mm wide needs a handrail on one side, wider needs both", () => {
  assert.strictEqual(T.guarding({ totalRise: 2600, going: 240, width: 900 }).handrailSides, 1);
  assert.strictEqual(T.guarding({ totalRise: 2600, going: 240, width: 1000 }).handrailSides, 1);
  assert.strictEqual(T.guarding({ totalRise: 2600, going: 240, width: 1200 }).handrailSides, 2);
});

test("handrail and guarding heights follow the home-stair figures", () => {
  const g = T.guarding({ totalRise: 2600, going: 240, width: 900 });
  assert.strictEqual(g.handrailMin, 900);
  assert.strictEqual(g.handrailMax, 1000);
  assert.strictEqual(g.guardingHeight, 900);
  assert.strictEqual(g.maxGap, 100);
});

test("balusters are spaced so no 100mm sphere passes between them", () => {
  const g = T.guarding({ totalRise: 2600, going: 240, width: 900 });
  // 14 risers, 13 goings of 240 = 3120mm run, 2600mm rise -> ~4061mm raked.
  assert.ok(g.railLength > 4000 && g.railLength < 4120, "raked length ~4061mm, got " + g.railLength);
  assert.ok(g.spindles >= 2);
  assert.ok(g.gap < 100, "every gap must be under 100mm, got " + g.gap);
});

test("guarding reports the raked length in inches when asked", () => {
  const g = T.guarding({ totalRise: 102.36, going: 9.45, width: 35.4, unit: "in" });
  assert.strictEqual(g.unit, "in");
  assert.ok(g.gap < 3.94); // 100mm is 3.94in, the gap stays under it
});

test("guarding waits for a floor height", () => {
  assert.strictEqual(T.guarding({ going: 240, width: 900 }).ok, false);
});
