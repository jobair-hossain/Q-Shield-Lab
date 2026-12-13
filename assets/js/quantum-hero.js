// Q-SHIELD Lab: interactive quantum-processor banner (used on every page).
// What the visitor sees, and what it means:
//  - Qubits sit on a honeycomb lattice, like the coupling map of a real superconducting quantum chip;
//    the faint lines between them are couplers. The hexagons double as a shield.
//  - Each qubit is drawn as a small atom. Its colour is its probability of reading |1> (cyan = |0>, violet = |1>),
//    which oscillates while the qubit is driven (Rabi oscillation). The orbiting electron marks its phase.
//  - A circuit runs continuously: a Hadamard gate flashes one qubit, then a gold two-qubit gate pulse travels
//    along a coupler and entangles the pair (gold wave). Entangled partners stay correlated.
//  - White packets are classical data moving through the processor. Red packets are threats: when one reaches
//    the lattice, the nearest honeycomb cell lights up as a shield and the threat dissolves.
//  - Hover: a small measurement probe. Qubits inside it collapse to |0> or |1>; an entangled partner collapses
//    to the same value. When the probe leaves, they slowly return to superposition.
//  - Click or tap: a small interference wave that kicks the phase of the qubits it passes.
(function () {
  var cv = document.querySelector('.hero-canvas');
  if (!cv || !cv.getContext) return;
  var host = cv.parentElement, ctx = cv.getContext('2d');
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var C0 = [94, 220, 255], C1 = [178, 140, 255];
  var GOLD = '255,203,112', RED = '255,96,122', LINK = '160,185,255';
  var PROBE = 46, WAVE_MAX = 150, TAU = Math.PI * 2;

  var W, H, A, nodes = [], edges = [], cells = [], pulses = [], pairs = [], waves = [], packets = [], threats = [];
  var mouse = null, par = { x: 0, y: 0 }, t = 0, running = true, nextGate = 30, nextThreat = 120;

  function mix(k) {
    return Math.round(C0[0] + (C1[0] - C0[0]) * k) + ',' + Math.round(C0[1] + (C1[1] - C0[1]) * k) + ',' + Math.round(C0[2] + (C1[2] - C0[2]) * k);
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function p1(n) { var s = Math.sin(n.th / 2); return s * s; }            // probability of |1>
  function px(n) { return n.x + n.dx; }
  function py(n) { return n.y + n.dy; }

  function build() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = host.clientWidth; H = host.clientHeight;
    if (!W || !H) return;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    A = W < 640 ? 40 : 50;                     // coupler length
    var h = A * Math.sqrt(3) / 2, rows = Math.ceil(H / h) + 2, idx = {};
    nodes = []; edges = []; cells = []; pulses = []; pairs = []; waves = []; packets = []; threats = [];

    // Triangular lattice; removing one of its three sub-lattices leaves a honeycomb.
    // The removed sites become the centres of the hexagonal "shield" cells.
    for (var j = -1; j < rows; j++) {
      for (var i = -rows; i < W / A + rows; i++) {
        var x = (i + j * 0.5) * A, y = j * h;
        if (x < -A || x > W + A || y < -A || y > H + A) continue;
        var ex = (x - W / 2) / (W * 0.36), ey = (y - H / 2) / (H * 0.45);
        var center = Math.max(0, 1 - Math.sqrt(ex * ex + ey * ey));   // 1 under the title, 0 at the edges
        if ((((i - j) % 3) + 3) % 3 === 0) { cells.push({ x: x, y: y, glow: 0, center: center }); continue; }
        idx[i + ',' + j] = nodes.length;
        nodes.push({
          x: x, y: y, dx: 0, dy: 0, i: i, j: j, nb: [], center: center,
          th: rnd(0, TAU), rabi: rnd(0.006, 0.016), ph: rnd(0, TAU), w: rnd(0.02, 0.045),
          orb: Math.random() < 0.45, tilt: rnd(0, Math.PI), r: rnd(1.9, 2.7),
          m: 0, bit: 0, mate: null, flash: 0
        });
      }
    }
    nodes.forEach(function (n, k) {
      [[1, 0], [0, 1], [-1, 1]].forEach(function (d) {
        var o = idx[(n.i + d[0]) + ',' + (n.j + d[1])];
        if (o !== undefined) { edges.push([k, o]); n.nb.push(o); nodes[o].nb.push(k); }
      });
    });
    var nPackets = Math.max(4, Math.round(nodes.length / 12));
    for (var p = 0; p < nPackets; p++) newPacket();
  }

  function newPacket() {
    var a = Math.floor(Math.random() * nodes.length);
    if (!nodes[a] || !nodes[a].nb.length) return;
    packets.push({ a: a, b: pick(nodes[a].nb), k: Math.random(), v: rnd(0.012, 0.022) });
  }

  function unpair(n) {
    if (!n.mate) return;
    var m = n.mate; m.mate = null; n.mate = null;
    pairs = pairs.filter(function (p) { return p.u !== n && p.v !== n; });
  }

  function step() {
    t++;
    // gentle parallax toward the pointer and a slow "breathing" of the lattice
    var tx = mouse ? (mouse.x - W / 2) / W * -12 : 0, ty = mouse ? (mouse.y - H / 2) / H * -8 : 0;
    par.x += (tx - par.x) * 0.05; par.y += (ty - par.y) * 0.05;

    nodes.forEach(function (n) {
      n.dx = par.x * (0.6 + n.center) + 2.4 * Math.sin(t * 0.012 + n.y * 0.031);
      n.dy = par.y * (0.6 + n.center) + 2.4 * Math.cos(t * 0.010 + n.x * 0.027);
      n.th += n.rabi; n.ph += n.w;
      if (n.flash > 0) n.flash = Math.max(0, n.flash - 0.025);

      if (mouse) {
        var d = Math.hypot(mouse.x - px(n), mouse.y - py(n));
        if (d < PROBE) {
          if (n.m < 0.05) {                                  // measurement: collapse
            n.bit = n.mate && n.mate.m > 0.05 ? n.mate.bit : (Math.random() < p1(n) ? 1 : 0);
            if (n.mate) { n.mate.bit = n.bit; n.mate.m = Math.max(n.mate.m, 0.9); }
          }
          n.m = Math.min(1, n.m + 0.1);
          return;
        }
      }
      n.m = Math.max(0, n.m - 0.01);                        // decoherence back to superposition
    });
    // entangled partners stay correlated
    pairs.forEach(function (p) { p.v.th = p.u.th; p.life--; });
    pairs.filter(function (p) { return p.life <= 0; }).forEach(function (p) { unpair(p.u); });

    // the running circuit: H gate, then a two-qubit gate along a coupler
    if (--nextGate <= 0 && nodes.length) {
      nextGate = Math.round(rnd(45, 85));
      var u = pick(nodes);
      if (u.nb.length && u.center < 0.75) {
        var v = nodes[pick(u.nb)];
        u.th = Math.PI / 2; u.flash = 1;
        pulses.push({ u: u, v: v, k: 0 });
      }
    }
    pulses = pulses.filter(function (p) {
      p.k += 0.03;
      if (p.k < 1) return true;
      unpair(p.u); unpair(p.v);
      p.u.mate = p.v; p.v.mate = p.u; p.v.th = p.u.th; p.v.flash = 1;
      pairs.push({ u: p.u, v: p.v, life: Math.round(rnd(420, 700)) });
      return false;
    });

    // classical data moving through the processor
    packets.forEach(function (p) {
      p.k += p.v;
      if (p.k >= 1) {
        var prev = p.a; p.a = p.b; p.k = 0;
        var opts = nodes[p.a].nb.filter(function (o) { return o !== prev; });
        p.b = opts.length ? pick(opts) : prev;
      }
    });

    // threats arrive from the sides and are stopped by a shield cell
    if (--nextThreat <= 0 && cells.length) {
      nextThreat = Math.round(rnd(160, 300));
      var targets = cells.filter(function (c) { return c.center < 0.2 && c.x > 0 && c.x < W && c.y > 0 && c.y < H; });
      if (targets.length) {
        var c = pick(targets), left = c.x < W / 2, sx = left ? -12 : W + 12, sy = rnd(H * 0.1, H * 0.9);
        threats.push({ x: sx, y: sy, c: c, trail: [] });
      }
    }
    threats = threats.filter(function (th) {
      var dx = th.c.x - th.x, dy = th.c.y - th.y, d = Math.hypot(dx, dy);
      if (d < A * 0.45) { th.c.glow = 1; return false; }
      th.trail.push([th.x, th.y]); if (th.trail.length > 14) th.trail.shift();
      th.x += dx / d * 1.6; th.y += dy / d * 1.6;
      return true;
    });
    cells.forEach(function (c) { if (c.glow > 0) c.glow = Math.max(0, c.glow - 0.012); });

    // interference waves from clicks
    waves = waves.filter(function (wv) {
      wv.r += 2.6;
      nodes.forEach(function (n) {
        var d = Math.hypot(px(n) - wv.x, py(n) - wv.y);
        if (Math.abs(d - wv.r) < 8 && !wv.hit.has(n)) { wv.hit.add(n); n.ph += 1.2; n.th += 0.6; n.flash = Math.max(n.flash, 0.7); }
      });
      return wv.r < WAVE_MAX;
    });
  }

  function hexPath(c, r) {
    ctx.beginPath();
    for (var k = 0; k < 6; k++) {
      var a = k * Math.PI / 3, x = c.x + par.x * (0.6 + c.center) + Math.cos(a) * r, y = c.y + par.y * (0.6 + c.center) + Math.sin(a) * r;
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // shield cells that just stopped a threat
    cells.forEach(function (c) {
      if (c.glow <= 0) return;
      var g = c.glow;
      hexPath(c, A * (0.98 + (1 - g) * 0.25));
      ctx.fillStyle = 'rgba(94,220,255,' + (g * 0.16) + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(94,220,255,' + (g * 0.85) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
    });

    // couplers
    ctx.lineWidth = 1;
    edges.forEach(function (e) {
      var a = nodes[e[0]], b = nodes[e[1]], fa = 1 - 0.7 * Math.max(a.center, b.center);
      ctx.strokeStyle = 'rgba(' + LINK + ',' + (0.13 * fa) + ')';
      ctx.beginPath(); ctx.moveTo(px(a), py(a)); ctx.lineTo(px(b), py(b)); ctx.stroke();
    });

    // entangled pairs: a pulsing gold wave along the coupler
    pairs.forEach(function (p) {
      var a = p.u, b = p.v, ax = px(a), ay = py(a), dx = px(b) - ax, dy = py(b) - ay, d = Math.hypot(dx, dy) || 1;
      var nx = -dy / d, ny = dx / d, amp = 3.2 + 1.5 * Math.sin(t * 0.08), fade = Math.min(1, p.life / 60);
      ctx.strokeStyle = 'rgba(' + GOLD + ',' + (0.75 * fade * (1 - 0.5 * Math.max(a.center, b.center))) + ')'; ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (var s = 0; s <= 16; s++) {
        var k = s / 16, off = Math.sin(k * Math.PI * 3 - t * 0.15) * amp * Math.sin(k * Math.PI);
        var x = ax + dx * k + nx * off, y = ay + dy * k + ny * off;
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    });

    // two-qubit gate pulses travelling along a coupler
    pulses.forEach(function (p) {
      var ax = px(p.u), ay = py(p.u), x = ax + (px(p.v) - ax) * p.k, y = ay + (py(p.v) - ay) * p.k;
      ctx.strokeStyle = 'rgba(' + GOLD + ',.55)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = 'rgba(' + GOLD + ',.95)'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
    });

    // classical data packets
    packets.forEach(function (p) {
      var a = nodes[p.a], b = nodes[p.b];
      if (!a || !b) return;
      var x = px(a) + (px(b) - px(a)) * p.k, y = py(a) + (py(b) - py(a)) * p.k, fa = 1 - 0.7 * Math.max(a.center, b.center);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.7 * fa) + ')'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, TAU); ctx.fill();
    });

    // threats and their trails
    threats.forEach(function (th) {
      th.trail.forEach(function (pt, k) {
        ctx.fillStyle = 'rgba(' + RED + ',' + (k / th.trail.length * 0.35) + ')';
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 1.4, 0, TAU); ctx.fill();
      });
      var g = ctx.createRadialGradient(th.x, th.y, 0, th.x, th.y, 9);
      g.addColorStop(0, 'rgba(' + RED + ',.7)'); g.addColorStop(1, 'rgba(' + RED + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(th.x, th.y, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgb(' + RED + ')'; ctx.beginPath(); ctx.arc(th.x, th.y, 2.2, 0, TAU); ctx.fill();
    });

    // interference waves
    waves.forEach(function (wv) {
      var al = 1 - wv.r / WAVE_MAX;
      [0, 12].forEach(function (off) {
        if (wv.r - off <= 0) return;
        ctx.strokeStyle = 'rgba(94,220,255,' + (al * (off ? 0.25 : 0.5)) + ')'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.r - off, 0, TAU); ctx.stroke();
      });
    });

    // the qubits
    ctx.font = '600 10px "Space Grotesk", system-ui, sans-serif'; ctx.textAlign = 'center';
    nodes.forEach(function (n) {
      var x = px(n), y = py(n), fa = 1 - 0.62 * n.center;
      var k = n.m > 0 ? p1(n) * (1 - n.m) + n.bit * n.m : p1(n);
      var col = mix(k), r = n.r + n.m * 1.1 + n.flash * 1.4;
      var g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.6);
      g.addColorStop(0, 'rgba(' + col + ',' + (0.5 * fa + n.flash * 0.3) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(' + (n.flash > 0.05 ? GOLD : col) + ',' + Math.min(1, 0.85 * fa + 0.15 + n.flash) + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      if (n.orb) {                                         // orbit; the electron's angle is the qubit's phase
        ctx.save(); ctx.translate(x, y); ctx.rotate(n.tilt);
        ctx.strokeStyle = 'rgba(' + col + ',' + (0.32 * fa) + ')'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 4.2, r * 1.6, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(' + col + ',' + (0.9 * fa) + ')';
        ctx.beginPath(); ctx.arc(Math.cos(n.ph) * r * 4.2, Math.sin(n.ph) * r * 1.6, 1.2, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (n.m > 0.55) {
        ctx.fillStyle = 'rgba(255,255,255,' + ((n.m - 0.55) * 2) + ')';
        ctx.fillText(n.bit ? '|1⟩' : '|0⟩', x, y - r - 7);
      }
    });

    // measurement probe
    if (mouse) {
      ctx.save(); ctx.translate(mouse.x, mouse.y); ctx.rotate(t * 0.02);
      ctx.strokeStyle = 'rgba(' + GOLD + ',.5)'; ctx.setLineDash([3, 6]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, PROBE, 0, TAU); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
      ctx.strokeStyle = 'rgba(' + GOLD + ',.75)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 6.5, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(' + GOLD + ',.95)'; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 2.6, 0, TAU); ctx.fill();
    }
  }

  function loop() {
    if (running && W) { step(); draw(); }
    requestAnimationFrame(loop);
  }

  build();
  // Fonts can load after the first frame; build once more so the canvas matches the final banner size.
  window.addEventListener('load', build);
  var lastW = 0;
  window.addEventListener('resize', function () { if (host.clientWidth !== lastW) { lastW = host.clientWidth; build(); if (reduced && W) draw(); } });

  if (reduced) {                                           // one calm, still frame
    for (var s = 0; s < 120; s++) step();
    draw();
    return;
  }

  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { running = es[0].isIntersecting && !document.hidden; }).observe(cv);
  document.addEventListener('visibilitychange', function () { running = !document.hidden; });

  function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  host.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') mouse = pos(e); });
  host.addEventListener('pointerleave', function () { mouse = null; });
  host.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a,button,input,select,textarea,label')) return;
    var p = pos(e);
    waves.push({ x: p.x, y: p.y, r: 0, hit: new Set() });
    if (waves.length > 4) waves.shift();
  });
  loop();
})();
