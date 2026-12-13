/* Block's Co soundtrack: quiet looping music. Browsers block sound until the visitor interacts,
   so it starts on the first click, tap or key, fades in, and the speaker button mutes it (remembered). */
(function () {
  try {
    var VOL = 0.2, KEY = 'blocksco-music';
    var audio = new Audio('assets/soundtrack.mp3');
    audio.loop = true; audio.preload = 'auto'; audio.volume = 0;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'music';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>' +
      '<path class="waves" d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/>' +
      '<path class="x" d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
    document.body.appendChild(btn);
    var muted = false;
    try { muted = localStorage.getItem(KEY) === 'off'; } catch (e) {}
    var fadeT = null;
    function fadeTo(target, ms, done) {
      clearInterval(fadeT);
      var start = audio.volume, t0 = Date.now();
      fadeT = setInterval(function () {
        var k = Math.min((Date.now() - t0) / ms, 1);
        audio.volume = Math.max(0, Math.min(1, start + (target - start) * k));
        if (k >= 1) { clearInterval(fadeT); if (done) done(); }
      }, 50);
    }
    function show(on) {
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-label', on ? 'Mute music' : 'Play music');
      btn.title = on ? 'Mute music' : 'Play music';
    }
    function play() {
      var p = audio.play();
      if (p && p.then) p.then(function () { show(true); fadeTo(VOL, 3000); }).catch(function () { show(false); });
      else { show(true); fadeTo(VOL, 3000); }
    }
    function stop() { show(false); fadeTo(0, 600, function () { audio.pause(); }); }
    show(false);
    btn.addEventListener('click', function () {
      if (btn.classList.contains('on')) { muted = true; stop(); }
      else { muted = false; play(); }
      try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) {}
    });
    var started = false;
    function first(e) {
      if (started) return; started = true;
      ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { removeEventListener(t, first, true); });
      if (e && e.target && e.target.closest && e.target.closest('.music')) return;   // the button handles itself
      if (!muted) play();
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { addEventListener(t, first, true); });
    // pause while the tab is hidden, carry on when it comes back
    document.addEventListener('visibilitychange', function () {
      if (!btn.classList.contains('on')) return;
      if (document.hidden) audio.pause(); else audio.play().catch(function () {});
    });
  } catch (err) { if (window.console) console.warn('music.js', err); }
})();
