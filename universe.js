/* Block's Co cinematic universe: floating glass cubes with scroll and pointer parallax. No libraries. */
(function () {
  var script = document.currentScript;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var GENTLE = reduce ? 0.65 : 1;   // calmer, never frozen: some PCs report 'reduce' with animations on
  try {
  var small = window.innerWidth < 720;
  var count = parseInt((script && script.dataset.cubes) || (small ? 9 : 18), 10);
  if (small && script && script.dataset.cubes) count = Math.max(4, Math.round(count * .6));
  var showNebula = !(script && script.dataset.nebula === 'off');

  var root = document.createElement('div');
  root.className = 'universe';
  root.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(root, document.body.firstChild);

  var nebulas = [];
  if (showNebula) {
    ['n1', 'n2', 'n3'].forEach(function (n, i) {
      var el = document.createElement('div');
      el.className = 'nebula ' + n;
      root.appendChild(el);
      nebulas.push({ el: el, depth: [0.06, 0.12, 0.18][i] });
    });
  }

  // seeded random so the layout is the same every visit
  var seed = 42;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  var cubes = [];
  for (var i = 0; i < count; i++) {
    var depth = 0.15 + rnd() * 0.85;            // 0.15 far .. 1 near
    var size = Math.round(14 + depth * 70);
    var wrap = document.createElement('div');
    wrap.className = 'cube-wrap ' + (depth < 0.4 ? 'far' : depth < 0.7 ? 'mid' : 'near');
    var cube = document.createElement('div');
    cube.className = 'cube';
    cube.style.setProperty('--s', size + 'px');
    cube.style.setProperty('--t', (18 + rnd() * 30).toFixed(1) + 's');
    cube.style.setProperty('--d', (-rnd() * 40).toFixed(1) + 's');
    cube.style.setProperty('--g', (5 + rnd() * 5).toFixed(1) + 's');
    for (var f = 0; f < 6; f++) cube.appendChild(document.createElement('i'));
    wrap.appendChild(cube);
    root.appendChild(wrap);
    cubes.push({ el: wrap, x: rnd(), y: rnd(), depth: depth, size: size, sway: rnd() * Math.PI * 2, roll: (rnd() - .5) * 0.25 });
  }

  var W = innerWidth, H = innerHeight, sy = scrollY, px = 0, py = 0, tpx = 0, tpy = 0, t0 = performance.now();
  function place(now) {
    var t = (now - t0) / 1000 * GENTLE;
    var span = H + 240;
    for (var i = 0; i < cubes.length; i++) {
      var c = cubes[i];
      var y = c.y * span - sy * c.depth * 0.9 - t * 6 * c.depth;   // drift up slowly, faster when scrolling
      y = ((y % span) + span) % span - 120;
      var x = c.x * W + Math.sin(t * 0.25 + c.sway) * 18 * c.depth + px * 30 * c.depth;
      y += py * 22 * c.depth;
      var r = sy * c.roll;
      c.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + r.toFixed(1) + 'deg)';
    }
    for (var n = 0; n < nebulas.length; n++) {
      nebulas[n].el.style.transform = 'translate3d(' + (px * 20).toFixed(1) + 'px,' + (-sy * nebulas[n].depth).toFixed(1) + 'px,0)';
    }
    var art = document.querySelector('.hero-mark');
    if (art) {
      var k = Math.min(sy / H, 1);
      art.style.transform = 'translateY(' + (sy * 0.25).toFixed(1) + 'px) scale(' + (1 - k * 0.08).toFixed(3) + ')';
      art.style.opacity = (1 - k * 0.5).toFixed(3);
    }
  }

  place(t0);

  function frame(now) {
    px += (tpx - px) * 0.06; py += (tpy - py) * 0.06;
    place(now);
    requestAnimationFrame(frame);
  }
  addEventListener('scroll', function () { sy = scrollY; }, { passive: true });
  addEventListener('resize', function () { W = innerWidth; H = innerHeight; });
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    tpx = e.clientX / W - 0.5; tpy = e.clientY / H - 0.5;
  }, { passive: true });
  requestAnimationFrame(frame);

  // shooting stars across the whole page, on their own layer over every section
  var sky = document.createElement('div');
  sky.className = 'shoot-layer';
  sky.setAttribute('aria-hidden', 'true');
  document.body.appendChild(sky);
  var pool = [];
  for (var q = 0; q < (small ? 2 : 4); q++) {
    var st = document.createElement('div');
    st.className = 'shoot';
    sky.appendChild(st);
    pool.push(st);
    st.addEventListener('animationend', function () { this.classList.remove('go'); });
  }
  function fire() {
    if (!document.hidden) {
      var st = null;
      for (var q = 0; q < pool.length; q++) if (!pool[q].classList.contains('go')) { st = pool[q]; break; }
      if (st) {
        var leftward = Math.random() < 0.65;                       // most fall right-to-left, some the other way
        var ang = (18 + Math.random() * 32) * Math.PI / 180;       // 18 to 50 degrees below level
        var dist = (small ? 220 : 320) + Math.random() * (small ? 180 : 360);
        var dx = Math.cos(ang) * dist * (leftward ? -1 : 1), dy = Math.sin(ang) * dist;
        var x0 = W * (leftward ? 0.25 + Math.random() * 0.8 : -0.05 + Math.random() * 0.75);
        var y0 = H * (-0.05 + Math.random() * 0.7);
        var len = 120 + Math.random() * 140, dur = 0.9 + Math.random() * 0.9;
        st.style.setProperty('--x0', x0 + 'px'); st.style.setProperty('--y0', y0 + 'px');
        st.style.setProperty('--x1', (x0 + dx) + 'px'); st.style.setProperty('--y1', (y0 + dy) + 'px');
        st.style.setProperty('--a', (Math.atan2(dy, dx) * 180 / Math.PI) + 'deg');
        st.style.setProperty('--len', len.toFixed(0) + 'px');
        st.style.setProperty('--dur', dur.toFixed(2) + 's');
        void st.offsetWidth; st.classList.add('go');
      }
    }
    setTimeout(fire, (small ? 3200 + Math.random() * 4000 : 1300 + Math.random() * 2700) / GENTLE);
  }
  setTimeout(fire, 1200);
  } catch (err) { if (window.console) console.warn('universe.js', err); }
})();
