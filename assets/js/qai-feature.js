// Q-SHIELD Lab: "Our Outreach Initiative" card for the Quantum-AI Innovators Lab (home page).
// The background is the same interactive quantum banner used on the Quantum-AI Innovators Lab website:
//   each dot is a "qubit" in superposition, its color drifting between |0> (cyan) and |1> (violet);
//   pairs joined by a gold wave line are entangled and always show opposite results;
//   moving the pointer measures nearby qubits (they collapse to 0 or 1 and orbit the pointer);
//   clicking or tapping sends out an interference wave that pushes them away.
// The card also shows the lab's live visitor numbers (real counts) when they are available.
(function () {
  var box = document.querySelector('.qai-feature');
  if (!box) return;

  // ---------- live visitor numbers ----------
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

  // ---------- the quantum banner (same code as the Quantum-AI Innovators Lab home banner) ----------
  var cv = box.querySelector('canvas.qfield');
  if (!cv || !cv.getContext) return;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var host = cv.parentElement, ctx = cv.getContext('2d');
  var big = true;
  var C0 = [111, 211, 255], C1 = [169, 155, 255], GOLD = '255,197,102';
  var W, H, dpr, qs = [], pairs = [], waves = [], mouse = null, running = true, t = 0;
  var mix = function (a, b, k) { return Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k); };
  var size = function () {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    if (!W || !H) return;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(big ? 84 : 46, W * H / (big ? 13000 : 16000)));
    qs = [];
    for (var i0 = 0; i0 < n; i0++) qs.push({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - .5) * .32, vy: (Math.random() - .5) * .32,
      r: 1.6 + Math.random() * 2.4, th: Math.random() * 6.28, w: .006 + Math.random() * .018,
      orb: Math.random() < .18, oa: Math.random() * 6.28, tilt: Math.random() * 3.14,
      m: 0, bit: 0, mate: null
    });
    pairs = [];
    for (var i = 0; i + 1 < qs.length && pairs.length < Math.round(n / 7); i += 2) { qs[i].mate = qs[i + 1]; qs[i + 1].mate = qs[i]; pairs.push([qs[i], qs[i + 1]]); }
  };
  var prob1 = function (q) { return q.mate && qs.indexOf(q) % 2 ? 1 - (Math.sin(q.mate.th) + 1) / 2 : (Math.sin(q.th) + 1) / 2; };
  var step = function () {
    t++;
    qs.forEach(function (q) {
      q.th += q.w; q.oa += .03;
      if (mouse) {
        var dx = mouse.x - q.x, dy = mouse.y - q.y, d = Math.hypot(dx, dy);
        if (d < 150) {
          if (q.m < .05) {
            q.bit = q.mate && q.mate.m > .05 ? 1 - q.mate.bit : (Math.random() < prob1(q) ? 1 : 0);
            if (q.mate) { q.mate.bit = 1 - q.bit; q.mate.m = Math.max(q.mate.m, .9); }
          }
          q.m = Math.min(1, q.m + .08);
          q.vx += (-dy / d) * .03 + dx / d * .004; q.vy += (dx / d) * .03 + dy / d * .004;
        }
      }
      if (!mouse || Math.hypot(mouse.x - q.x, mouse.y - q.y) > 150) q.m = Math.max(0, q.m - .012);
      waves.forEach(function (wv) {
        var d = Math.hypot(q.x - wv.x, q.y - wv.y);
        if (Math.abs(d - wv.r) < 14 && d > 1) { var f = 1.6 * (1 - wv.r / wv.max); q.vx += (q.x - wv.x) / d * f; q.vy += (q.y - wv.y) / d * f; }
      });
      var sp = Math.hypot(q.vx, q.vy), max = mouse ? 2.2 : 1.6;
      if (sp > max) { q.vx *= max / sp; q.vy *= max / sp; }
      q.vx *= .985; q.vy *= .985;
      if (sp < .12) { q.vx += (Math.random() - .5) * .04; q.vy += (Math.random() - .5) * .04; }
      q.x += q.vx; q.y += q.vy;
      if (q.x < -10) q.x = W + 10; if (q.x > W + 10) q.x = -10;
      if (q.y < -10) q.y = H + 10; if (q.y > H + 10) q.y = -10;
    });
    waves = waves.filter(function (wv) { return (wv.r += 5) < wv.max; });
  };
  var draw = function () {
    ctx.clearRect(0, 0, W, H);
    // probability waves drifting across the banner
    ctx.lineWidth = 1.2;
    for (var k = 0; k < 3; k++) {
      ctx.strokeStyle = 'rgba(' + (k === 1 ? '169,155,255' : '111,211,255') + ',' + (.07 + k * .02) + ')';
      ctx.beginPath();
      for (var x = 0; x <= W; x += 12) {
        var y = H * (.3 + k * .22) + Math.sin(x * (.006 + k * .002) + t * (.012 + k * .004)) * (26 + k * 8) * Math.sin(t * .004 + k);
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    // faint links between nearby qubits
    for (var i = 0; i < qs.length; i++) for (var j = i + 1; j < qs.length; j++) {
      var a = qs[i], b = qs[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 110 && a.mate !== b) { ctx.strokeStyle = 'rgba(160,190,255,' + ((1 - d / 110) * .16) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    // entangled pairs: a wavy line that pulses
    pairs.forEach(function (p) {
      var a = p[0], b = p[1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 320 || d < 1) return;
      var nx = -dy / d, ny = dx / d, amp = 5 + 3 * Math.sin(t * .05), al = (1 - d / 320) * (.35 + .4 * Math.max(a.m, b.m));
      ctx.strokeStyle = 'rgba(' + GOLD + ',' + al + ')'; ctx.lineWidth = 1.3; ctx.setLineDash([]);
      ctx.beginPath();
      for (var s = 0; s <= 24; s++) {
        var kk = s / 24, off = Math.sin(kk * Math.PI * 4 - t * .12) * amp * Math.sin(kk * Math.PI);
        var px = a.x + dx * kk + nx * off, py = a.y + dy * kk + ny * off;
        s ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    });
    // measurement field around the pointer
    if (mouse) {
      ctx.save(); ctx.translate(mouse.x, mouse.y); ctx.rotate(t * .01);
      ctx.strokeStyle = 'rgba(' + GOLD + ',.35)'; ctx.setLineDash([4, 10]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 150, 0, 6.29); ctx.stroke();
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(' + GOLD + ',.18)'; ctx.beginPath(); ctx.arc(0, 0, 70 + 8 * Math.sin(t * .06), 0, 6.29); ctx.stroke();
      ctx.restore();
    }
    // interference ripples
    waves.forEach(function (wv) {
      var al = 1 - wv.r / wv.max;
      [0, 18, 36].forEach(function (off) { if (wv.r - off > 0) { ctx.strokeStyle = 'rgba(111,211,255,' + (al * (.5 - off / 100)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(wv.x, wv.y, wv.r - off, 0, 6.29); ctx.stroke(); } });
    });
    // the qubits
    ctx.font = '600 11px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
    qs.forEach(function (q) {
      var sup = prob1(q), kq = q.m > 0 ? sup * (1 - q.m) + q.bit * q.m : sup;
      var col = mix(C0, C1, kq), r = q.r + q.m * 1.6;
      var g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 4);
      g.addColorStop(0, 'rgba(' + col + ',.55)'); g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, r * 4, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgb(' + col + ')'; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.29); ctx.fill();
      if (q.orb) {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.tilt);
        ctx.strokeStyle = 'rgba(' + col + ',.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, r * 5, r * 2, 0, 0, 6.29); ctx.stroke();
        ctx.fillStyle = 'rgba(' + col + ',.9)'; ctx.beginPath(); ctx.arc(Math.cos(q.oa) * r * 5, Math.sin(q.oa) * r * 2, 1.4, 0, 6.29); ctx.fill();
        ctx.restore();
      }
      if (q.m > .6) { ctx.fillStyle = 'rgba(255,255,255,' + ((q.m - .6) * 2.2) + ')'; ctx.fillText(q.bit ? '|1⟩' : '|0⟩', q.x, q.y - r - 8); }
    });
  };
  var loop = function () { if (running && W) { step(); draw(); } requestAnimationFrame(loop); };
  size(); if (W) draw();
  addEventListener('resize', function () { size(); if (W) draw(); });
  if (reduced) return;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { running = es[0].isIntersecting; }).observe(cv);
  var pos = function (e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  host.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') mouse = pos(e); });
  host.addEventListener('pointerleave', function () { mouse = null; });
  host.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a,button,input,select,textarea,label')) return;
    var p = pos(e);
    waves.push({ x: p.x, y: p.y, r: 0, max: Math.max(W, H) * .6 });
  });
  loop();
})();
