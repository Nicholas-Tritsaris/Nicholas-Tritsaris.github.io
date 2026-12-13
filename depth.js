/* Block's Co depth: mouse and scroll parallax, 3D tilt on cards. No libraries. */
(function () {
  try {
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var G = reduce ? 0.65 : 1;   // calmer, never frozen
    var root = document.documentElement;
    root.style.setProperty('--dg', G);
    var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;

    // eased mouse position for the whole page (-0.5 .. 0.5)
    var tmx = 0, tmy = 0, mx = 0, my = 0;
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5;
    }, { passive: true });

    var secs = [].slice.call(document.querySelectorAll('.section'));
    var lastMx = '', lastMy = '';
    function frame() {
      mx += (tmx - mx) * 0.07; my += (tmy - my) * 0.07;
      var a = mx.toFixed(4), b = my.toFixed(4);
      if (a !== lastMx) { root.style.setProperty('--mx', a); lastMx = a; }
      if (b !== lastMy) { root.style.setProperty('--my', b); lastMy = b; }
      var h = innerHeight;
      for (var i = 0; i < secs.length; i++) {
        var r = secs[i].getBoundingClientRect();
        if (r.bottom < -h || r.top > h * 2) continue;
        var p = (r.top + Math.min(r.height, h) / 2 - h / 2) / h;
        p = Math.max(-1, Math.min(1, p));
        var ps = p.toFixed(3);
        if (secs[i]._sp !== ps) {
          secs[i]._sp = ps;
          secs[i].style.setProperty('--sp', ps);
          secs[i].style.setProperty('--spa', Math.abs(p).toFixed(3));
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // 3D tilt with a moving light on every card (mouse only; phones keep the flat cards)
    if (!fine) return;
    [].forEach.call(document.querySelectorAll('.card'), function (c) {
      var solo = c.parentElement === document.body;   // profile card: no 3D parent, so it carries its own perspective
      var max = (solo ? 7 : c.classList.contains('panel') || c.classList.contains('project') ? 5 : 9) * G;
      c.classList.add('tilt');
      var g = document.createElement('span');
      g.className = 'glare'; g.setAttribute('aria-hidden', 'true');
      c.appendChild(g);
      var rect = null;
      c.addEventListener('pointerenter', function () { rect = c.getBoundingClientRect(); });
      c.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        if (!rect) rect = c.getBoundingClientRect();
        var x = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
        var y = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
        if (solo) {
          c.style.transform = 'perspective(1100px) rotateX(' + (-y * max * 2).toFixed(2) + 'deg) rotateY(' + (x * max * 2).toFixed(2) + 'deg)';
        } else {
          var ang = Math.min(Math.hypot(x, y) * 2, 1) * max;
          c.style.rotate = (-y).toFixed(3) + ' ' + x.toFixed(3) + ' 0 ' + ang.toFixed(2) + 'deg';
        }
        c.style.setProperty('--cx', x.toFixed(3)); c.style.setProperty('--cy', y.toFixed(3));
        c.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%'); c.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%');
        c.classList.add('tilting');
      });
      c.addEventListener('pointerleave', function () {
        rect = null;
        c.classList.remove('tilting');
        if (solo) c.style.transform = ''; else c.style.rotate = '';
        c.style.setProperty('--cx', 0); c.style.setProperty('--cy', 0);
      });
    });
  } catch (err) { if (window.console) console.warn('depth.js', err); }
})();
