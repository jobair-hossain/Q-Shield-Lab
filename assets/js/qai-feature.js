// Q-SHIELD Lab — "Quantum-AI Innovators Lab" feature on the home page.
// Qubits drift in superposition (their color moves between |0> cyan and |1> violet).
// Moving the pointer near them "measures" them: they collapse to |0> or |1> and show the label.
// Clicking sends out a ripple. Also shows the lab's live visitor numbers when they are available.
(function () {
  var box = document.querySelector('.qai-feature');
  if (!box) return;

  // ---------- live visitor numbers (real counts from the QAI lab's stats file) ----------
  var tile = box.querySelector('[data-qai-visitors]');
  if (tile && window.fetch) {
    fetch('https://raw.githubusercontent.com/jobair-hossain/QAI-Innovators-Lab/stats/visitor-stats.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (s) {
        if (!s || !s.visitors) return;
        var n = Object.keys(s.countries || {}).length;
        tile.querySelector('b').textContent = Number(s.visitors).toLocaleString('en-US');
        tile.querySelector('span').textContent = 'Visitors' + (n ? ' from ' + n + (n === 1 ? ' country' : ' countries') : '');
        tile.hidden = false;
      })
      .catch(function () {});
  }

  // ---------- interactive qubit field ----------
  var canvas = box.querySelector('.qai-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, dpr = 1, qubits = [], pairs = [], ripples = [];
  var ptr = { x: -999, y: -999, on: false };
  var running = false, visible = true, t0 = performance.now();
  var C0 = [63, 224, 232], C1 = [167, 139, 250], GOLD = [255, 194, 61];
  var RADIUS = 120;

  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t | 0, a[1] + (b[1] - a[1]) * t | 0, a[2] + (b[2] - a[2]) * t | 0]; }

  function build() {
    var r = box.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var count = Math.max(18, Math.min(46, Math.round(W * H / 9000)));
    qubits = [];
    for (var i = 0; i < count; i++) {
      qubits.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - .5) * .28, vy: (Math.random() - .5) * .28,
        r: 2 + Math.random() * 2.4, phase: Math.random() * 6.28, speed: .5 + Math.random() * .9,
        m: 0, out: 0
      });
    }
    pairs = [];
    for (var j = 0; j + 1 < Math.min(count, 10); j += 2) pairs.push([j, j + 1]);
  }

  function frame(now) {
    var t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);

    // entangled pairs: soft gold wave between partners
    pairs.forEach(function (p) {
      var a = qubits[p[0]], b = qubits[p[1]];
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 260) return;
      ctx.beginPath();
      for (var s = 0; s <= 24; s++) {
        var u = s / 24, w = Math.sin(u * Math.PI * 4 + t * 3) * 3 * Math.sin(u * Math.PI);
        var x = a.x + dx * u - dy / (d || 1) * w, y = a.y + dy * u + dx / (d || 1) * w;
        s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = rgba(GOLD, .32 * (1 - d / 260));
      ctx.lineWidth = 1.2; ctx.stroke();
    });

    // near links
    for (var i = 0; i < qubits.length; i++) {
      for (var k = i + 1; k < qubits.length; k++) {
        var A = qubits[i], B = qubits[k], dd = Math.hypot(A.x - B.x, A.y - B.y);
        if (dd < 95) {
          ctx.strokeStyle = 'rgba(214,195,240,' + (.13 * (1 - dd / 95)) + ')';
          ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
        }
      }
    }

    // ripples
    ripples = ripples.filter(function (rp) { return t - rp.t < 1.4; });
    ripples.forEach(function (rp) {
      var age = (t - rp.t) / 1.4;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, 12 + age * 180, 0, 6.283);
      ctx.strokeStyle = rgba(C0, .5 * (1 - age)); ctx.lineWidth = 2; ctx.stroke();
    });

    // qubits
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    qubits.forEach(function (q) {
      if (!reduce) {
        q.x += q.vx; q.y += q.vy;
        if (q.x < -10) q.x = W + 10; if (q.x > W + 10) q.x = -10;
        if (q.y < -10) q.y = H + 10; if (q.y > H + 10) q.y = -10;
      }
      var d = ptr.on ? Math.hypot(q.x - ptr.x, q.y - ptr.y) : 999;
      var near = d < RADIUS;
      if (near && q.m === 0) q.out = Math.random() < .5 ? 0 : 1;   // measurement picks a result
      q.m += ((near ? 1 : 0) - q.m) * .12;
      var sup = (Math.sin(t * q.speed + q.phase) + 1) / 2;          // superposition: drifting between |0> and |1>
      var col = mix(mix(C0, C1, sup), q.out ? C1 : C0, q.m);
      var glow = q.r * (3.2 + q.m * 2.2);
      var g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, glow);
      g.addColorStop(0, rgba(col, .55 + q.m * .3)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, glow, 0, 6.283); ctx.fill();
      ctx.fillStyle = rgba(col, .95); ctx.beginPath(); ctx.arc(q.x, q.y, q.r + q.m, 0, 6.283); ctx.fill();
      if (q.m > .5) {
        ctx.fillStyle = 'rgba(255,255,255,' + ((q.m - .5) * 1.8) + ')';
        ctx.fillText(q.out ? '|1⟩' : '|0⟩', q.x, q.y - q.r - 8);
      }
    });

    if (ptr.on) {
      ctx.beginPath(); ctx.arc(ptr.x, ptr.y, RADIUS, 0, 6.283);
      ctx.strokeStyle = 'rgba(214,195,240,.16)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    }

    if (running) requestAnimationFrame(frame);
  }

  function start() { if (!running && visible && !reduce) { running = true; requestAnimationFrame(frame); } }
  function stop() { running = false; }

  box.addEventListener('pointermove', function (e) {
    var r = box.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true;
    box.classList.add('is-measuring');
    if (reduce) requestAnimationFrame(frame);
  });
  box.addEventListener('pointerleave', function () { ptr.on = false; box.classList.remove('is-measuring'); if (reduce) requestAnimationFrame(frame); });
  box.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a,button')) return;
    var r = box.getBoundingClientRect();
    ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: (performance.now() - t0) / 1000 });
    qubits.forEach(function (q) { q.phase = Math.random() * 6.28; });   // a click re-prepares the superposition
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; visible ? start() : stop(); }).observe(box);
  }
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { build(); if (reduce) frame(performance.now()); }, 150); });

  build();
  if (reduce) frame(performance.now()); else start();
})();
