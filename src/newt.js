// Newt, the little newel post at the bottom of the stairs. Newt gives a tip
// when tapped and changes face to match the plan: happy when the stair passes,
// thinking when something is close to a limit, a little worried when the stair
// breaks a rule or there's no height in yet. The app tells Newt the mood; Newt
// never changes it on a timer of its own. Everything Newt says goes through the
// bubble's live region so a screen reader hears it, and Newt holds still if
// you've asked for reduced motion.
(function () {
  "use strict";
  var btn = document.getElementById("newt");
  var bubble = document.getElementById("newt-bubble");
  if (!btn) { window.Newt = { react: function () {}, context: function () {}, say: function () {} }; return; }

  var still = matchMedia("(prefers-reduced-motion: reduce)");
  var tipKey = "start";
  var bubbleTimer = null, taps = [];

  var TIPS = {
    start: [
      "Hi, I'm Newt. Tell me the height from floor to floor and I'll work out your steps.",
      "The height is fixed, so the stair has to split into equal steps. That's why a rise is rarely a round number.",
      "Pick how deep each tread is. Deeper treads are gentler to walk but eat more floor."
    ],
    ok: [
      "This stair passes the home rules. Every step is the same, and the angle is comfortable.",
      "Looks good. Mark your rise on a batten and it'll come out even all the way up.",
      "A clean one. The 2× rise plus going lands in the comfy band, so it won't feel steep or stretched."
    ],
    watch: [
      "Close to a limit here. Nudge the tread depth and watch the angle come down.",
      "It climbs, but one line is near the edge. A slightly deeper tread usually fixes it."
    ],
    fail: [
      "This one breaks a rule. Check the red line below, it tells you which.",
      "Too steep or too tall a step. A deeper tread or one more step usually sorts it."
    ],
    toolong: [
      "The stair fits the height but runs past the floor space you have. A steeper stair or a turn with a landing shortens it.",
      "It's longer than your run. Shave the tread depth a touch, or add a quarter-turn."
    ],
    needrise: [
      "Pop in the floor-to-floor height and I'll size the steps.",
      "I need the total height first, measured from one finished floor to the next."
    ]
  };

  function pick(key) {
    var list = TIPS[key] || TIPS.start;
    return list[Math.floor(Math.random() * list.length)];
  }

  var FACES = {
    happy: "M 25 40 Q 32 46 39 40",
    think: "M 25 42 Q 32 39 39 42",
    worry: "M 25 43 Q 32 38 39 43"
  };

  function setMood(m) {
    var mouth = document.getElementById("newt-mouth");
    if (mouth) mouth.setAttribute("d", FACES[m] || FACES.happy);
    btn.classList.toggle("is-worry", m === "worry");
    btn.classList.toggle("is-ok", m === "happy");
  }

  function say(text) {
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.add("show");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { bubble.classList.remove("show"); }, 7000);
  }

  // The app calls this with the latest result so Newt's face and tip match
  // what's on screen.
  function context(info) {
    info = info || {};
    if (!info.hasRise) { tipKey = "needrise"; setMood("worry"); return; }
    if (info.tooLong) { tipKey = "toolong"; setMood("worry"); return; }
    if (!info.ok) { tipKey = "fail"; setMood("worry"); return; }
    if (info.watch) { tipKey = "watch"; setMood("think"); return; }
    tipKey = "ok";
    setMood("happy");
  }

  function react() {
    say(pick(tipKey));
    taps.push(Date.now());
    taps = taps.filter(function (t) { return Date.now() - t < 1500; });
    if (taps.length >= 5 && !still.matches) {
      btn.classList.add("glow");
      setTimeout(function () { btn.classList.remove("glow"); }, 800);
      taps = [];
    }
  }

  btn.addEventListener("click", react);
  btn.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); react(); }
  });

  setMood("happy");
  window.Newt = { react: react, context: context, say: say };
})();
