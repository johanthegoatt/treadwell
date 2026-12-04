// Treadwell page glue: read the form, ask the core to plan the stair, show the
// steps and the rule checks, and draw the stair to scale. Keeps no state of its
// own beyond the form; the maths all lives in core.js. Updates live as you type.
(function () {
  "use strict";
  var T = window.Treadwell;

  function $(id) { return document.getElementById(id); }
  function num(id) { var v = parseFloat($(id).value); return isFinite(v) ? v : 0; }
  function radio(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  }

  function fmtLen(n, unit) {
    if (n === null || n === undefined || !isFinite(n)) return "—";
    return (unit === "in" ? n.toFixed(2) : Math.round(n).toLocaleString()) + (unit === "in" ? "in" : "mm");
  }

  function readForm() {
    return {
      unit: radio("unit") === "in" ? "in" : "mm",
      totalRise: num("totalRise"),
      going: num("going"),
      preferredRise: num("preferredRise"),
      width: num("width"),
      loft: $("loft").checked
    };
  }

  function render() {
    var f = readForm();
    var p = T.plan(f);
    var unit = f.unit;
    var hasRise = p.ok !== false || p.reason !== "needRise";
    hasRise = f.totalRise > 0;

    if (!hasRise) {
      $("risers").textContent = "—";
      $("riseOut").textContent = "—";
      $("pitchOut").textContent = "—";
      $("runOut").textContent = "—";
      $("summary").textContent = "Put in your floor-to-floor height and I'll lay out the steps.";
      $("checks").innerHTML = "";
      $("guard").innerHTML = "";
      drawStair(0, 0, 0, unit);
      if (window.Newt) window.Newt.context({ hasRise: false });
      return;
    }

    $("risers").textContent = p.risers;
    $("riseOut").textContent = fmtLen(p.rise, unit);
    $("pitchOut").textContent = p.pitch === null ? "—" : p.pitch + "°";
    $("runOut").textContent = fmtLen(p.totalGoing, unit);

    // Does it fit the floor length, if one was given?
    var run = num("run");
    var fit = run > 0 ? T.fitsRun(f, run) : null;
    var tooLong = fit ? fit.fits === false : false;

    var summary = p.risers + " steps, each rising " + fmtLen(p.rise, unit) +
      " with a " + fmtLen(p.going, unit) + " going. ";
    if (p.ok && !tooLong) {
      summary += "This passes the home-stair rules.";
    } else if (tooLong) {
      summary += "It passes the rules but needs " + fmtLen(fit.totalGoing, unit) +
        " of floor and you have " + fmtLen(run, unit) + " — " + fmtLen(fit.over, unit) + " too long.";
    } else {
      summary += "It breaks a rule below, so it's worth adjusting.";
    }
    $("summary").textContent = summary;

    // Rule checks.
    var ul = $("checks");
    ul.innerHTML = "";
    p.checks.forEach(function (c) {
      var li = document.createElement("li");
      li.className = c.pass ? "pass" : "fail";
      var mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = c.pass ? "✓" : "✕";
      mark.setAttribute("aria-hidden", "true");
      var lab = document.createElement("span");
      lab.className = "c-label";
      lab.textContent = c.label;
      var det = document.createElement("span");
      det.className = "c-detail";
      det.textContent = c.detail;
      li.appendChild(mark); li.appendChild(lab); li.appendChild(det);
      ul.appendChild(li);
    });
    if (tooLong) {
      var li = document.createElement("li");
      li.className = "fail";
      li.innerHTML = '<span class="mark" aria-hidden="true">✕</span><span class="c-label">Fits your floor length</span><span class="c-detail">' +
        fmtLen(fit.over, unit) + " too long</span>";
      ul.appendChild(li);
    }

    drawStair(p.risers, p.rise, p.going, unit);
    renderGuard(f, unit);

    // Is anything close to a limit? Nudge Newt to "watch".
    var watch = p.ok && (
      (p.pitch !== null && p.pitch >= 40) ||
      (p.comfort !== null && (p.comfort <= 570 || p.comfort >= 680)) ||
      p.rise >= 210
    );

    if (window.Newt) {
      window.Newt.context({ hasRise: true, ok: p.ok, watch: watch, tooLong: tooLong });
    }
  }

  // The handrail and guarding list.
  function renderGuard(f, unit) {
    var g = T.guarding(f);
    var ul = $("guard");
    ul.innerHTML = "";
    if (!g.ok) return;
    var rows = [
      ["Handrail", g.handrailSides === 2
        ? "both sides (the flight is wider than 1000" + unit + ")"
        : "one side is enough (the flight is 1000" + unit + " or less)"],
      ["Handrail height", g.handrailMin + "–" + g.handrailMax + unit + " above the pitch line"],
      ["Guarding height", g.guardingHeight + unit + " to the flight and landing"],
      ["Balusters", g.spindles + " at " + fmtLen(g.spindleWidth, unit) +
        ", about " + fmtLen(g.gap, unit) + " apart (under the " + g.maxGap + unit + " gap)"],
      ["Rail length up the slope", fmtLen(g.railLength, unit)]
    ];
    rows.forEach(function (r) {
      var li = document.createElement("li");
      var lab = document.createElement("span");
      lab.className = "c-label";
      lab.textContent = r[0];
      var det = document.createElement("span");
      det.className = "c-detail";
      det.textContent = r[1];
      li.appendChild(lab); li.appendChild(det);
      ul.appendChild(li);
    });
  }

  // Draw the stair side-on, to scale, inside the SVG. One triangle of steps plus
  // a dashed pitch line from the bottom nosing to the top.
  function drawStair(risers, rise, going, unit) {
    var svg = $("draw");
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (!risers || !(rise > 0) || !(going > 0)) return;

    var W = 400, H = 220, pad = 20;
    var totalRise = rise * risers;
    var totalGoing = going * (risers - 1 || 1);
    var scale = Math.min((W - pad * 2) / Math.max(totalGoing, 1), (H - pad * 2) / Math.max(totalRise, 1));
    var x0 = pad, y0 = H - pad;

    function x(mm) { return x0 + mm * scale; }
    function y(mm) { return y0 - mm * scale; }

    // The steps as a single path.
    var d = "M " + x(0) + " " + y(0);
    for (var i = 0; i < risers; i++) {
      var baseG = i * going;
      d += " L " + x(baseG) + " " + y((i + 1) * rise);        // up the riser
      if (i < risers - 1) d += " L " + x((i + 1) * going) + " " + y((i + 1) * rise); // along the going
    }
    var steps = document.createElementNS("http://www.w3.org/2000/svg", "path");
    steps.setAttribute("d", d);
    steps.setAttribute("fill", "none");
    steps.setAttribute("stroke", "#b4532a");
    steps.setAttribute("stroke-width", "2");
    steps.setAttribute("stroke-linejoin", "round");
    svg.appendChild(steps);

    // Dashed pitch line.
    var pitch = document.createElementNS("http://www.w3.org/2000/svg", "line");
    pitch.setAttribute("x1", x(0)); pitch.setAttribute("y1", y(0));
    pitch.setAttribute("x2", x(totalGoing)); pitch.setAttribute("y2", y(totalRise));
    pitch.setAttribute("stroke", "#8a8a8a");
    pitch.setAttribute("stroke-width", "1");
    pitch.setAttribute("stroke-dasharray", "4 3");
    svg.appendChild(pitch);
  }

  function setUnitLabels() {
    var u = radio("unit") === "in" ? "in" : "mm";
    Array.prototype.forEach.call(document.querySelectorAll("[data-unit]"), function (el) {
      el.textContent = u;
    });
  }

  var form = $("form");
  form.addEventListener("input", render);
  form.addEventListener("change", function (e) {
    if (e.target && e.target.name === "unit") setUnitLabels();
    render();
  });

  setUnitLabels();
  render();
})();
