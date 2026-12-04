// Treadwell core: plan a staircase that fits the floor-to-floor height and
// passes the UK building rules. Give it the total height to climb and a few
// choices, and it works out how many steps you need, the exact rise of each
// one, the going (how deep each tread is), the pitch, and how much floor length
// the stair eats up. No DOM in here, so the same file runs in the page and
// under `node --test`.
//
// The rules it checks against
// ---------------------------
// These come from Approved Document K (Protection from falling, 2013), the
// guidance to Part K of the Building Regulations for England, for a private
// stair in a home:
//
//   - Every rise is the same height, between 150mm and 220mm.
//   - Every going (the flat part you step on, measured nosing to nosing) is at
//     least 220mm.
//   - The pitch (the angle of the stair) is no steeper than 42 degrees.
//   - Twice the rise plus the going sits between 550mm and 700mm. This is the
//     old stair-builder's comfort rule and Approved Document K repeats it; a
//     stair that breaks it feels either cramped or stretched to walk.
//   - Headroom above the pitch line is at least 2000mm (1800mm is allowed over
//     a loft conversion stair).
//
// The number of steps is not a free choice. The total height is fixed by your
// floors, so the stair has to divide into a whole number of equal rises. You
// pick roughly how tall you want each step, Treadwell finds the nearest whole
// number of steps to that, and then every rise is the height divided by that
// count. That is why a stair almost never has a round rise like 200mm exactly.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Treadwell = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // The Approved Document K limits for a private (home) stair, in millimetres
  // and degrees.
  var LIMITS = {
    maxRise: 220,
    minRise: 150,
    minGoing: 220,
    maxPitch: 42,       // degrees
    comfortLow: 550,    // 2 * rise + going, mm
    comfortHigh: 700,
    headroom: 2000,     // mm above the pitch line
    loftHeadroom: 1800, // relaxed headroom allowed over a loft conversion
    maxRisersPerFlight: 16 // a flight should break for a landing beyond this
  };

  var DEG = 180 / Math.PI;

  function round(n, dp) {
    var f = Math.pow(10, dp || 0);
    return Math.round(n * f) / f;
  }
  function clampNum(v, min) {
    var n = Number(v);
    if (!isFinite(n)) return min || 0;
    return n < (min || 0) ? (min || 0) : n;
  }

  // Pick the number of risers. The height is fixed, so divide it by the rise
  // the person would like and round to the nearest whole step. Never fewer than
  // one.
  function riserCount(totalRise, preferredRise) {
    var pref = clampNum(preferredRise, 1) || 190;
    var n = Math.round(totalRise / pref);
    return n < 1 ? 1 : n;
  }

  // The pitch of the stair in degrees from the rise and going of one step.
  function pitch(rise, going) {
    if (!(going > 0)) return 90;
    return round(Math.atan(rise / going) * DEG, 1);
  }

  // Plan the stair. Pass the total floor-to-floor rise, the going you want for
  // each tread, and roughly how tall you'd like each step. Everything is in the
  // unit you pass (default mm); set unit:"in" to work in inches and the limits
  // are converted for you.
  function plan(opts) {
    opts = opts || {};
    var toMm = opts.unit === "in" ? 25.4 : 1;
    var totalRise = clampNum(opts.totalRise) * toMm;
    var going = clampNum(opts.going) * toMm;
    var preferredRise = (clampNum(opts.preferredRise) || 190 / (opts.unit === "in" ? 25.4 : 1)) * toMm;
    var loft = !!opts.loft;

    if (!(totalRise > 0)) {
      return { ok: false, reason: "needRise", risers: 0, goings: 0 };
    }

    var risers = riserCount(totalRise, preferredRise);
    var rise = totalRise / risers;
    // A flat tread for every riser except the last, which meets the top floor.
    var goings = risers - 1;
    if (going <= 0) going = 0;

    var totalGoing = goings * going;             // the floor length the stair uses
    var p = going > 0 ? pitch(rise, going) : null;
    var comfort = going > 0 ? 2 * rise + going : null;

    var checks = [];
    function check(id, label, pass, detail) {
      checks.push({ id: id, label: label, pass: pass, detail: detail });
    }

    check("rise", "Rise height",
      rise <= LIMITS.maxRise && rise >= LIMITS.minRise,
      round(rise, 1) + "mm (allowed " + LIMITS.minRise + "–" + LIMITS.maxRise + "mm)");

    if (going > 0) {
      check("going", "Going depth",
        going >= LIMITS.minGoing,
        round(going, 1) + "mm (at least " + LIMITS.minGoing + "mm)");
      check("pitch", "Pitch",
        p <= LIMITS.maxPitch,
        p + "° (no steeper than " + LIMITS.maxPitch + "°)");
      check("comfort", "Step comfort (2× rise + going)",
        comfort >= LIMITS.comfortLow && comfort <= LIMITS.comfortHigh,
        round(comfort, 0) + "mm (should be " + LIMITS.comfortLow + "–" + LIMITS.comfortHigh + "mm)");
    }

    check("flight", "Risers in one flight",
      risers <= LIMITS.maxRisersPerFlight,
      risers + " (break for a landing above " + LIMITS.maxRisersPerFlight + ")");

    var ok = checks.every(function (c) { return c.pass; });

    // Convert back to the working unit for display.
    var fromMm = opts.unit === "in" ? 1 / 25.4 : 1;
    var dp = opts.unit === "in" ? 2 : 1;

    return {
      ok: ok,
      unit: opts.unit === "in" ? "in" : "mm",
      risers: risers,
      goings: goings,
      rise: round(rise * fromMm, dp),
      going: round(going * fromMm, dp),
      pitch: p,
      comfort: comfort === null ? null : round(comfort * fromMm, dp),
      totalRise: round(totalRise * fromMm, dp),
      totalGoing: round(totalGoing * fromMm, dp),
      headroom: loft ? round(LIMITS.loftHeadroom * fromMm, dp) : round(LIMITS.headroom * fromMm, dp),
      checks: checks
    };
  }

  // Handrail and guarding for the same stair, from Approved Document K section 1
  // (handrails) and section 3 (guarding) for a home. Pass the flight width along
  // with the stair; the rise and going come from plan(). It gives:
  //
  //   - how many sides need a handrail: one on a flight up to 1000mm wide, both
  //     sides when it is wider than that;
  //   - the handrail height, 900mm to 1000mm above the pitch line;
  //   - the guarding (balustrade) height, 900mm for a flight or landing in a home;
  //   - how many balusters fill the raked length so that no 100mm sphere can pass
  //     between them, which is the rule that stops a small child slipping through.
  //
  // The handrail and the guarding both run up the slope, so their length is the
  // raked length, not the floor length.
  function guarding(opts) {
    opts = opts || {};
    var toMm = opts.unit === "in" ? 25.4 : 1;
    var fromMm = opts.unit === "in" ? 1 / 25.4 : 1;
    var dp = opts.unit === "in" ? 2 : 1;

    var totalRiseMm = clampNum(opts.totalRise) * toMm;
    if (!(totalRiseMm > 0)) return { ok: false, reason: "needRise" };

    var p = plan(opts);
    var totalGoingMm = p.totalGoing * toMm;
    var widthMm = clampNum(opts.width) * toMm;
    var twoSides = widthMm > 1000;

    var railLenMm = Math.sqrt(totalRiseMm * totalRiseMm + totalGoingMm * totalGoingMm);

    // 41mm is a common stock baluster; keep every gap under 100mm by spacing the
    // balusters no more than one baluster plus 99mm apart, with one at each end.
    var spindleWidthMm = (clampNum(opts.spindleWidth) || 41) * toMm;
    var maxGapMm = 99;
    var spindles = 2;
    if (railLenMm > spindleWidthMm) {
      spindles = Math.ceil((railLenMm - spindleWidthMm) / (spindleWidthMm + maxGapMm)) + 1;
      if (spindles < 2) spindles = 2;
    }
    var gapMm = spindles > 1 ? (railLenMm - spindles * spindleWidthMm) / (spindles - 1) : 0;
    if (gapMm < 0) gapMm = 0;

    return {
      ok: true,
      unit: opts.unit === "in" ? "in" : "mm",
      handrailSides: widthMm > 0 ? (twoSides ? 2 : 1) : 1,
      width: round(widthMm * fromMm, dp),
      handrailMin: round(900 * fromMm, dp),
      handrailMax: round(1000 * fromMm, dp),
      guardingHeight: round(900 * fromMm, dp),
      maxGap: round(100 * fromMm, dp),
      railLength: round(railLenMm * fromMm, dp),
      spindleWidth: round(spindleWidthMm * fromMm, dp),
      spindles: spindles,
      gap: round(gapMm * fromMm, dp)
    };
  }

  // Does this stair fit a run of floor length you have? Returns the overshoot
  // (positive if it's too long for the space) in the working unit.
  function fitsRun(opts, availableRun) {
    var p = plan(opts);
    var run = clampNum(availableRun);
    return {
      totalGoing: p.totalGoing,
      availableRun: run,
      fits: run > 0 ? p.totalGoing <= run : null,
      over: run > 0 ? round(p.totalGoing - run, opts.unit === "in" ? 2 : 1) : null
    };
  }

  return {
    LIMITS: LIMITS,
    round: round,
    pitch: pitch,
    riserCount: riserCount,
    plan: plan,
    guarding: guarding,
    fitsRun: fitsRun
  };
});
