/* Block's Co: spinning galaxy and the orbit around the star, drawn on canvas. No libraries. */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var GENTLE = reduce ? 0.65 : 1;   // calmer, never frozen
  var small = window.innerWidth < 720;
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var TAU = Math.PI * 2;
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  var loops = [];
  function size(cv) {
    var r = cv.getBoundingClientRect(), d = cv.classList.contains('galaxy') ? 1 : DPR;
    cv.width = Math.max(1, Math.round(r.width * d));
    cv.height = Math.max(1, Math.round(r.height * d));
    cv._d = d;
    return { w: r.width, h: r.height };
  }
  function watch(el, loop) {
    loop.on = true;
    if ('IntersectionObserver' in window) {
      try { new IntersectionObserver(function (es) { loop.on = es[0].isIntersecting; }).observe(el); } catch (err) { loop.on = true; }
    }
    loops.push(loop);
  }

  /* ---------- Galaxy: a tilted spiral disc of stars that really turns ---------- */
  var COLORS = ['233,224,255', '200,170,255', '179,136,255', '150,110,255', '255,190,240', '160,180,255'];
  document.querySelectorAll('canvas.galaxy').forEach(function (cv) {
    var n = parseInt(cv.dataset.n || '900', 10);
    if (small) n = Math.round(n * 0.5);
    var alpha = parseFloat(cv.dataset.alpha || '1');
    var speed = parseFloat(cv.dataset.speed || '1');
    var ctx = cv.getContext('2d');
    var dim = size(cv);
    var stars = [];
    for (var i = 0; i < n; i++) {
      var arm = i % 3;
      var r = Math.pow(rnd(), 0.75);                        // 0 centre .. 1 rim
      var a = arm * TAU / 3 + r * 5.2 + (rnd() - 0.5) * (0.9 - r * 0.5);
      stars.push({
        r: r, a: a,
        w: (0.35 + 0.65 / Math.sqrt(r + 0.08)) * 0.05,     // inner stars turn faster
        s: rnd() < 0.06 ? 1.6 + rnd() * 1.4 : 0.5 + rnd() * 1.1,
        c: COLORS[(rnd() * COLORS.length) | 0],
        b: 0.35 + rnd() * 0.65, tw: rnd() * TAU
      });
    }
    var scrolly = cv.dataset.scroll === '1';
    var sy = scrollY, ssy = scrollY, mx = 0, my = 0, tmx = 0, tmy = 0;
    if (scrolly) {
      addEventListener('scroll', function () { sy = scrollY; }, { passive: true });
      addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5;
      }, { passive: true });
    }
    var last = performance.now();
    function draw(now, still) {
      var dt = Math.min((now - last) / 1000, 0.05) * GENTLE; last = now;
      var w = dim.w, h = dim.h;
      // ease towards the real scroll position so the turn feels smooth
      ssy += (sy - ssy) * (still ? 1 : 0.08);
      mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;
      var k = scrolly ? ssy / Math.max(h, 1) : 0;             // screens scrolled
      var vel = scrolly ? (sy - ssy) / Math.max(h, 1) : 0;    // how fast you are scrolling
      var rot = (-14 + k * 38) * Math.PI / 180, cosR = Math.cos(rot), sinR = Math.sin(rot);
      var tilt = 0.42 + 0.33 * (0.5 - 0.5 * Math.cos(Math.min(k, 3) * 1.05));   // turns to face you
      var twist = k * 0.9 + vel * 2.2;                        // arms wind tighter as you scroll
      var cx = w / 2 + Math.sin(k * 1.3) * w * 0.12 + mx * 40;
      var cy = h * parseFloat(cv.dataset.cy || '0.5') + Math.min(k, 1) * h * 0.08 + my * 30;
      var R = Math.min(w * 0.48, h * 1.05) * (1 + Math.min(k, 2) * 0.12);
      if (scrolly) cv.style.opacity = (1 - Math.min(k, 1) * 0.45).toFixed(3);
      ctx.setTransform(cv._d, 0, 0, cv._d, 0, 0);
      if (still) { ctx.clearRect(0, 0, w, h); }
      else {                                                  // fade the last frame for light trails
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,' + (0.16 + Math.min(Math.abs(vel) * 0.3, 0.1)).toFixed(3) + ')';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.32);
      g.addColorStop(0, 'rgba(225,205,255,' + (0.10 * alpha) + ')');
      g.addColorStop(1, 'rgba(124,77,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.34, R * 0.34 * tilt * 1.6, rot, 0, TAU); ctx.fill();
      for (var i = 0; i < stars.length; i++) {
        var p = stars[i];
        if (!still) p.a += p.w * dt * speed * (1 + Math.min(Math.abs(vel) * 6, 3));
        var a = p.a + twist * p.r * 2.4;
        var x = Math.cos(a) * p.r * R, y = Math.sin(a) * p.r * R * tilt;
        var X = cx + x * cosR - y * sinR, Y = cy + x * sinR + y * cosR;
        var depth = 0.75 + 0.25 * Math.sin(a);
        var tw = still ? 1 : 0.75 + 0.25 * Math.sin(now / 600 + p.tw);
        var o = p.b * tw * depth * alpha * (1 - p.r * 0.45);
        var s = p.s * depth;
        if (s > 1.6) {
          ctx.beginPath(); ctx.arc(X, Y, s * 2.2, 0, TAU);
          ctx.fillStyle = 'rgba(' + p.c + ',' + (o * 0.18).toFixed(3) + ')'; ctx.fill();
        }
        ctx.fillStyle = 'rgba(' + p.c + ',' + o.toFixed(3) + ')';
        ctx.fillRect(X - s / 2, Y - s / 2, s, s);
      }
    }
    var loop = { draw: draw, resize: function () { dim = size(cv); } };
    try { draw(performance.now(), true); } catch (err) { if (window.console) console.warn('galaxy', err); return; }
    watch(cv, loop);
  });

  /* ---------- Orbit: crystal shards and comets circling the star in 3D ---------- */
  var holder = document.querySelector('.hero-star');
  if (holder) {
    var back = document.createElement('canvas'), front = document.createElement('canvas');
    back.className = 'orbit orbit-back'; front.className = 'orbit orbit-front';
    back.setAttribute('aria-hidden', 'true'); front.setAttribute('aria-hidden', 'true');
    holder.insertBefore(back, holder.firstChild); holder.appendChild(front);
    var bctx = back.getContext('2d'), fctx = front.getContext('2d');
    var od = size(back); size(front);

    // two tilted rings, in star-SVG units (400 x 380, centre 200,190), drawn on a canvas 1.5x wider
    var rings = [
      { rx: 182, ry: 56, rot: -14, dir: 1, sp: 0.55 },
      { rx: 150, ry: 34, rot: 22, dir: -1, sp: 0.8 }
    ];
    var shards = [], dust = [], comets = [];
    for (var i = 0; i < (small ? 10 : 16); i++) shards.push({ k: i % 2 ? 0 : (i % 4 ? 0 : 1), a: rnd() * TAU, j: (rnd() - 0.5) * 10, s: 3 + rnd() * 4, spin: rnd() * TAU, vs: (rnd() - 0.5) * 3 });
    for (i = 0; i < (small ? 40 : 80); i++) dust.push({ k: rnd() < 0.7 ? 0 : 1, a: rnd() * TAU, j: (rnd() - 0.5) * 16, s: 0.6 + rnd() * 1.2, tw: rnd() * TAU });
    comets.push({ k: 0, a: 0.4 }, { k: 0, a: 0.4 + Math.PI }, { k: 1, a: 2.1 });

    function pt(k, a, j) {
      var rg = rings[k], rr = rg.rot * Math.PI / 180;
      var x = Math.cos(a) * (rg.rx + j), y = Math.sin(a) * (rg.ry + j * 0.3);
      return { x: x * Math.cos(rr) - y * Math.sin(rr), y: x * Math.sin(rr) + y * Math.cos(rr), z: Math.sin(a) };
    }
    var olast = performance.now();
    function odraw(now, still) {
      var dt = Math.min((now - olast) / 1000, 0.05) * GENTLE; olast = now;
      var w = od.w, h = od.h, sc = w / 600, cx = w / 2, cy = h / 2;
      [bctx, fctx].forEach(function (c) { c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; });
      function ctxFor(z) { return z > 0 ? fctx : bctx; }
      // dust
      dust.forEach(function (d) {
        if (!still) d.a += rings[d.k].sp * rings[d.k].dir * dt * 0.6;
        var p = pt(d.k, d.a, d.j), c = ctxFor(p.z), dep = 0.55 + 0.45 * (p.z + 1) / 2;
        var o = (still ? 0.6 : 0.45 + 0.35 * Math.sin(now / 400 + d.tw)) * dep;
        c.fillStyle = 'rgba(225,212,255,' + o.toFixed(3) + ')';
        c.beginPath(); c.arc(cx + p.x * sc, cy + p.y * sc, d.s * dep * sc * 1.4, 0, TAU); c.fill();
      });
      // comets with gradient light trails
      comets.forEach(function (m) {
        var rg = rings[m.k];
        if (!still) m.a += rg.sp * rg.dir * dt;
        var steps = 40, span = 1.9;
        for (var s = steps; s > 0; s--) {
          var a0 = m.a - rg.dir * span * s / steps, a1 = m.a - rg.dir * span * (s - 1) / steps;
          var p0 = pt(m.k, a0, 0), p1 = pt(m.k, a1, 0), f = 1 - s / steps;
          var dep = 0.55 + 0.45 * (p1.z + 1) / 2, c = ctxFor(p1.z);
          c.strokeStyle = 'rgba(' + (f > 0.7 ? '245,238,255' : '190,155,255') + ',' + (Math.min(1, f * f * 1.15) * dep).toFixed(3) + ')';
          c.lineWidth = (0.8 + f * 4.4) * dep * sc * 1.4; c.lineCap = 'round';
          c.beginPath(); c.moveTo(cx + p0.x * sc, cy + p0.y * sc); c.lineTo(cx + p1.x * sc, cy + p1.y * sc); c.stroke();
        }
        var hp = pt(m.k, m.a, 0), hc = ctxFor(hp.z), hd = 0.6 + 0.4 * (hp.z + 1) / 2;
        var X = cx + hp.x * sc, Y = cy + hp.y * sc, R = 16 * hd * sc;
        var g = hc.createRadialGradient(X, Y, 0, X, Y, R);
        g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.25, 'rgba(210,185,255,.6)'); g.addColorStop(1, 'rgba(124,77,255,0)');
        hc.fillStyle = g; hc.beginPath(); hc.arc(X, Y, R, 0, TAU); hc.fill();
        sparkle(hc, X, Y, 9 * hd * sc, now / 900, 0.9);
      });
      // crystal shards: little faceted diamonds that tumble as they orbit
      shards.forEach(function (d) {
        var rg = rings[d.k];
        if (!still) { d.a += rg.sp * rg.dir * dt * 0.8; d.spin += d.vs * dt; }
        var p = pt(d.k, d.a, d.j), c = ctxFor(p.z), dep = 0.5 + 0.5 * (p.z + 1) / 2;
        var X = cx + p.x * sc, Y = cy + p.y * sc, s = d.s * dep * sc * 1.5, sq = Math.abs(Math.cos(d.spin));
        c.save(); c.translate(X, Y); c.rotate(d.spin * 0.4);
        c.globalAlpha = 0.55 + 0.45 * dep;
        c.fillStyle = 'rgba(230,218,255,.9)';
        c.beginPath(); c.moveTo(0, -s * 1.6); c.lineTo(s * (0.35 + sq * 0.65), 0); c.lineTo(0, s * 1.6); c.closePath(); c.fill();
        c.fillStyle = 'rgba(140,95,255,.85)';
        c.beginPath(); c.moveTo(0, -s * 1.6); c.lineTo(-s * (0.35 + (1 - sq) * 0.65), 0); c.lineTo(0, s * 1.6); c.closePath(); c.fill();
        c.globalAlpha = 1; c.restore();
        if (sq > 0.92 && dep > 0.7) sparkle(c, X, Y, s * 2.2, 0, 0.5);
      });
    }
    function sparkle(c, x, y, r, a, o) {
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = 'rgba(255,255,255,' + o + ')';
      c.beginPath();
      c.moveTo(0, -r); c.quadraticCurveTo(0, 0, r, 0); c.quadraticCurveTo(0, 0, 0, r);
      c.quadraticCurveTo(0, 0, -r, 0); c.quadraticCurveTo(0, 0, 0, -r); c.fill();
      c.restore();
    }
    var oloop = { draw: odraw, resize: function () { od = size(back); size(front); } };
    try { odraw(performance.now(), true); watch(holder, oloop); } catch (err) { if (window.console) console.warn('orbit', err); }
  }

  if (!loops.length) return;
  var visible = !document.hidden;
  document.addEventListener('visibilitychange', function () { visible = !document.hidden; });
  addEventListener('resize', function () { loops.forEach(function (l) { l.resize(); }); });
  function tick(now) {
    if (visible) for (var i = 0; i < loops.length; i++) if (loops[i].on) {
      try { loops[i].draw(now, false); } catch (err) { loops[i].on = false; if (window.console) console.warn('galaxy loop', err); }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
