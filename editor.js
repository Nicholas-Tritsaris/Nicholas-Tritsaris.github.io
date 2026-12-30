/* xxt3ny editor: opens from "designed by hail codax!", edits site.json live, saves a draft in this browser, publishes with a GitHub token. */
(function () {
  'use strict';
  var S = window.Site;
  // SHA-256 of the unlock code. This only hides the code from a quick look; the GitHub token is what protects publishing.
  var HASH = '8b3f326cff9eee66589a066a667f8d522ee6668b1ae92d4387a35b67dca3863c';
  var REPO = 'Nicholas-Tritsaris/xxt3ny', BRANCH = 'main';
  var UNLOCK = 'xxt3ny-unlocked', TOKEN = 'xxt3ny-gh-token';

  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---------- lock ---------- */
  function sha(t) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  var lock = $('#lock'), form = $('#lockForm'), input = $('#lockInput');
  $('#credit').addEventListener('click', function () {
    if (sessionStorage.getItem(UNLOCK) === '1') return openEditor();
    lock.hidden = false; input.value = ''; $('#lockIco').className = 'fa-solid fa-lock';
    setTimeout(function () { input.focus(); }, 50);
  });
  $('#lockCancel').addEventListener('click', function () { lock.hidden = true; });
  lock.addEventListener('click', function (e) { if (e.target === lock) lock.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lock.hidden = true; });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    sha(input.value.trim().toLowerCase()).then(function (h) {
      if (h === HASH) {
        sessionStorage.setItem(UNLOCK, '1');
        $('#lockIco').className = 'fa-solid fa-lock-open';
        setTimeout(function () { lock.hidden = true; openEditor(); }, 450);
      } else {
        form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
        input.value = ''; input.focus();
      }
    });
  });

  /* ---------- editor shell ---------- */
  var ed = $('#editor'), tab = 'profile';
  ed.classList.add('ed');
  var TABS = [['profile', 'profile'], ['look', 'look'], ['badges', 'badges'], ['links', 'connections'], ['projects', 'projects'], ['widgets', 'widgets'], ['stickers', 'stickers'], ['music', 'music'], ['banner', 'banner + tab'], ['save', 'save + publish']];

  function openEditor() {
    S.editing = true; document.body.classList.add('editing'); ed.hidden = false; draw(); bindStickers();
  }
  function closeEditor() { S.editing = false; document.body.classList.remove('editing'); ed.hidden = true; }

  function changed(redraw) { S.saveDraft(); S.renderAll(); if (redraw) draw(); }

  function draw() {
    var keep = $('.ed-body', ed) ? $('.ed-body', ed).scrollTop : 0;
    ed.textContent = '';
    var top = el('div', 'ed-top'); top.appendChild(el('b', null, 'edit site'));
    var x = el('button'); x.type = 'button'; x.setAttribute('aria-label', 'Close editor'); x.appendChild(el('i', 'fa-solid fa-xmark')); x.onclick = closeEditor;
    top.appendChild(x); ed.appendChild(top);
    var tabs = el('div', 'ed-tabs');
    TABS.forEach(function (t) {
      var b = el('button', t[0] === tab ? 'on' : '', t[1]); b.type = 'button';
      b.onclick = function () { tab = t[0]; draw(); $('.ed-body', ed).scrollTop = 0; };
      tabs.appendChild(b);
    });
    ed.appendChild(tabs);
    var body = el('div', 'ed-body'); ed.appendChild(body);
    PAGES[tab](body);
    body.scrollTop = keep;
  }
  S.redrawEditor = function () { if (!ed.hidden) draw(); };

  /* ---------- field builders (bound to an object + key) ---------- */
  function label(parent, t) { parent.appendChild(el('label', null, t)); }
  function note(parent, t, kind) { var n = el('p', 'note' + (kind ? ' ' + kind : '')); n.textContent = t; parent.appendChild(n); return n; }
  function text(parent, lab, obj, key, ph, onChange) {
    label(parent, lab);
    var i = el('input'); i.type = 'text'; i.value = obj[key] == null ? '' : obj[key]; if (ph) i.placeholder = ph;
    i.oninput = function () { obj[key] = i.value; changed(false); };
    if (onChange) i.onchange = onChange;
    parent.appendChild(i); return i;
  }
  function num(parent, lab, obj, key) {
    label(parent, lab);
    var i = el('input'); i.type = 'number'; i.value = obj[key] == null ? 0 : obj[key];
    i.oninput = function () { obj[key] = parseFloat(i.value) || 0; changed(false); };
    parent.appendChild(i); return i;
  }
  function area(parent, lab, get, set, ph) {
    label(parent, lab);
    var t = el('textarea'); t.value = get(); if (ph) t.placeholder = ph;
    t.oninput = function () { set(t.value); changed(false); };
    parent.appendChild(t); return t;
  }
  function check(parent, lab, obj, key, redraw) {
    var l = el('label', 'chk'), i = el('input'); i.type = 'checkbox'; i.checked = !!obj[key];
    i.onchange = function () { obj[key] = i.checked; changed(redraw); };
    l.appendChild(i); l.appendChild(document.createTextNode(lab)); parent.appendChild(l); return i;
  }
  function select(parent, lab, obj, key, options, redraw) {
    if (lab) label(parent, lab);
    var s = el('select');
    options.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; s.appendChild(op); });
    s.value = obj[key];
    s.onchange = function () { obj[key] = s.value; changed(redraw !== false); };
    parent.appendChild(s); return s;
  }
  function color(parent, lab, obj, key) {
    var l = el('label'); l.appendChild(document.createTextNode(lab));
    var i = el('input'); i.type = 'color'; i.value = /^#[0-9a-f]{6}$/i.test(obj[key]) ? obj[key] : '#000000';
    i.oninput = function () { obj[key] = i.value; changed(false); };
    l.appendChild(i); parent.appendChild(l);
  }
  function image(parent, lab, obj, key, ph) {
    label(parent, lab);
    var row = el('div', 'row2');
    var i = el('input'); i.type = 'text'; i.value = obj[key] || ''; i.placeholder = ph || 'paste an image link';
    i.oninput = function () { obj[key] = i.value.trim(); changed(false); };
    var up = el('button', 'mini', 'upload'); up.type = 'button';
    var f = el('input'); f.type = 'file'; f.accept = 'image/*,video/mp4'; f.hidden = true;
    up.onclick = function () { f.click(); };
    f.onchange = function () {
      var file = f.files[0]; if (!file) return;
      up.textContent = '…';
      uploadFile(file).then(function (url) { obj[key] = url; i.value = url; changed(false); up.textContent = 'upload'; })
        .catch(function (err) { up.textContent = 'upload'; alert(err.message || String(err)); });
    };
    row.appendChild(i); row.appendChild(up); row.appendChild(f); parent.appendChild(row);
  }
  function btn(parent, t, fn, cls) { var b = el('button', cls || '', t); b.type = 'button'; b.onclick = fn; parent.appendChild(b); return b; }

  // a list editor with show / move / delete on each item
  function list(parent, arr, title, fields, showKey) {
    arr.forEach(function (item, idx) {
      var box = el('div', 'item'), bar = el('div', 'bar');
      if (showKey) {
        var c = el('input'); c.type = 'checkbox'; c.checked = !!item[showKey]; c.title = 'show';
        c.onchange = function () { item[showKey] = c.checked; changed(false); };
        bar.appendChild(c);
      }
      bar.appendChild(el('b', null, title(item) || 'untitled'));
      btn(bar, '↑', function () { if (idx > 0) { arr.splice(idx - 1, 0, arr.splice(idx, 1)[0]); changed(true); } }).title = 'move up';
      btn(bar, '↓', function () { if (idx < arr.length - 1) { arr.splice(idx + 1, 0, arr.splice(idx, 1)[0]); changed(true); } }).title = 'move down';
      btn(bar, '✕', function () { arr.splice(idx, 1); changed(true); }).title = 'delete';
      box.appendChild(bar);
      fields(box, item);
      parent.appendChild(box);
    });
  }

  /* ---------- pages ---------- */
  var PLATFORMS = [
    ['fa-brands fa-discord', 'Discord'], ['fa-brands fa-instagram', 'Instagram'], ['fa-brands fa-tiktok', 'TikTok'], ['fa-brands fa-youtube', 'YouTube'],
    ['fa-brands fa-x-twitter', 'X / Twitter'], ['fa-brands fa-spotify', 'Spotify'], ['fa-brands fa-github', 'GitHub'], ['fa-brands fa-twitch', 'Twitch'],
    ['fa-brands fa-steam', 'Steam'], ['fa-brands fa-snapchat', 'Snapchat'], ['fa-brands fa-telegram', 'Telegram'], ['fa-brands fa-threads', 'Threads'],
    ['fa-brands fa-pinterest', 'Pinterest'], ['fa-brands fa-reddit', 'Reddit'], ['fa-brands fa-soundcloud', 'SoundCloud'], ['fa-solid fa-cube', 'Roblox'],
    ['fa-solid fa-gun', 'Guns.lol'], ['fa-solid fa-globe', 'Website'], ['fa-solid fa-envelope', 'Email'], ['fa-solid fa-link', 'Other']
  ];
  var BADGES = [
    ['Verified', 'fa-solid fa-circle-check', '#3b82f6'], ['Premium', 'fa-solid fa-gem', '#a855f7'], ['Owner', 'fa-solid fa-crown', '#eab308'],
    ['Developer', 'fa-solid fa-code', '#22c55e'], ['Booster', 'fa-solid fa-bolt', '#ec4899'], ['Staff', 'fa-solid fa-shield-halved', '#5865f2'],
    ['Early supporter', 'fa-solid fa-star', '#f97316'], ['Bug hunter', 'fa-solid fa-bug', '#10b981']
  ];
  var PRESETS = {
    light: { bg: '#ffffff', card: '#ffffff', ink: '#0b0b0b', soft: '#3a3a3a', mute: '#8a8a8a', line: '#e4e4e4', accent: '#0b0b0b' },
    dark: { bg: '#0b0b0c', card: '#141416', ink: '#f4f4f5', soft: '#c4c4c8', mute: '#7a7a80', line: '#26262a', accent: '#f4f4f5' },
    midnight: { bg: '#0a0f1f', card: '#111830', ink: '#e8ecff', soft: '#b8c0e0', mute: '#6d78a3', line: '#222c4d', accent: '#7c8cff' },
    rose: { bg: '#fff5f7', card: '#ffffff', ink: '#2a0f17', soft: '#5c3442', mute: '#b08392', line: '#f5d6de', accent: '#e11d48' },
    mint: { bg: '#f2fbf6', card: '#ffffff', ink: '#0b2618', soft: '#2f5642', mute: '#7da08d', line: '#d3eedf', accent: '#10b981' }
  };
  var EMOJI = ['⭐', '✨', '💀', '🖤', '🔥', '🦋', '💿', '🎧', '👑', '🌙', '🍒', '⛓️'];

  var PAGES = {
    profile: function (b) {
      var p = S.cfg.profile;
      text(b, 'name', p, 'name');
      check(b, 'use my Discord display name instead', p, 'useDiscordName');
      check(b, 'show my @username from Discord', p, 'showHandle');
      text(b, 'description', p, 'tagline');
      text(b, 'location', p, 'location', 'leave empty to hide');
      select(b, 'profile picture', p.avatar, 'source', [['discord', 'live from Discord'], ['custom', 'my own image']]);
      image(b, p.avatar.source === 'custom' ? 'image' : 'backup image (used if Discord is unavailable)', p.avatar, 'url');
      select(b, 'avatar decoration', p.decoration, 'source', [['discord', 'live from Discord'], ['custom', 'my own image'], ['none', 'none']]);
      if (p.decoration.source === 'custom') image(b, 'decoration image (transparent png, gif or apng)', p.decoration, 'url');
      check(b, 'show online status dot', p, 'showStatus');
      check(b, 'show Discord custom status', p, 'showCustomStatus');
      area(b, 'bio (leave a blank line between paragraphs)', function () { return (p.bio || []).join('\n\n'); },
        function (v) { p.bio = v.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean); });
      note(b, 'Links: [text](https://link). Bold: **text**.');
      var h = S.cfg.hero;
      label(b, 'typing words at the top (comma separated)');
      var w = el('input'); w.type = 'text'; w.value = (h.words || []).join(', ');
      w.oninput = function () { h.words = w.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean); changed(false); };
      b.appendChild(w);
      text(b, 'enter screen text', h, 'enterText');
      text(b, 'scroll hint text', h, 'scrollText');
      text(b, 'Discord user id', S.cfg, 'discordId', '', function () { S.startLanyard(); });
    },

    look: function (b) {
      var t = S.cfg.theme;
      label(b, 'presets');
      var row = el('div', 'btns');
      Object.keys(PRESETS).forEach(function (k) { btn(row, k, function () { Object.assign(t, PRESETS[k]); changed(true); }); });
      b.appendChild(row);
      label(b, 'colours');
      var g = el('div', 'colors');
      [['bg', 'background'], ['card', 'cards'], ['ink', 'main text'], ['soft', 'body text'], ['mute', 'faint text'], ['line', 'borders'], ['accent', 'accent']]
        .forEach(function (c) { color(g, c[1], t, c[0]); });
      b.appendChild(g);
      select(b, 'font', t, 'font', S.fonts.map(function (f) { return [f, f]; }), false);
      check(b, 'black and white images (colour on hover)', t, 'grayscale');
      check(b, 'custom cursor', t, 'cursor');
    },

    badges: function (b) {
      note(b, 'Tick a badge to show it next to your name. Untick to hide it.');
      list(b, S.cfg.badges, function (x) { return x.label; }, function (box, x) {
        text(box, 'name', x, 'label');
        text(box, 'icon (Font Awesome class)', x, 'icon', 'fa-solid fa-star');
        var g = el('div', 'colors'); color(g, 'colour', x, 'color'); box.appendChild(g);
      }, 'show');
      label(b, 'add a badge');
      var row = el('div', 'btns');
      BADGES.forEach(function (p) { btn(row, p[0], function () { S.cfg.badges.push({ label: p[0], icon: p[1], color: p[2], show: true }); changed(true); }); });
      btn(row, 'custom', function () { S.cfg.badges.push({ label: 'new badge', icon: 'fa-solid fa-star', color: '#0b0b0b', show: true }); changed(true); });
      b.appendChild(row);
    },

    links: function (b) {
      list(b, S.cfg.connections, function (x) { return x.label; }, function (box, x) {
        text(box, 'name', x, 'label');
        text(box, 'link', x, 'url', 'https://');
        var known = PLATFORMS.some(function (p) { return p[0] === x.icon; });
        select(box, 'icon', { v: known ? x.icon : 'custom' }, 'v', PLATFORMS.concat([['custom', 'custom class…']]), false)
          .onchange = function (e) { if (e.target.value !== 'custom') { x.icon = e.target.value; changed(true); } else { x.icon = x.icon || 'fa-solid fa-link'; draw(); } };
        if (!known) text(box, 'icon class', x, 'icon', 'fa-brands fa-…');
      }, 'show');
      var row = el('div', 'btns');
      btn(row, 'add connection', function () { S.cfg.connections.push({ label: 'new link', url: 'https://', icon: 'fa-solid fa-link', show: true }); changed(true); });
      b.appendChild(row);
    },

    projects: function (b) {
      text(b, 'section title', S.cfg, 'projectsTitle', 'projects');
      list(b, S.cfg.projects, function (x) { return x.name; }, function (box, x) {
        text(box, 'name', x, 'name');
        area(box, 'description', function () { return x.text || ''; }, function (v) { x.text = v; });
        text(box, 'status', x, 'status', 'live, beta, in progress…');
        text(box, 'link to open it (optional)', x, 'url', 'https://');
        text(box, 'link to the code (optional)', x, 'code', 'https://github.com/…');
        text(box, 'icon (Font Awesome class)', x, 'icon', 'fa-solid fa-code');
      }, 'show');
      var row = el('div', 'btns');
      btn(row, 'add project', function () { S.cfg.projects.push({ name: 'new project', status: '', icon: 'fa-solid fa-code', text: '', url: '', code: '', show: true }); changed(true); });
      b.appendChild(row);
    },

    widgets: function (b) {
      note(b, 'Widgets sit beside your profile card (left or right). On phones they stack under it.');
      var TYPES = [['discord', 'Discord status'], ['clock', 'clock'], ['spotify', 'now playing'], ['text', 'text'], ['image', 'image'], ['link', 'link button']];
      list(b, S.cfg.widgets, function (x) { return (x.title || x.type) + ' · ' + x.side; }, function (box, x) {
        select(box, 'type', x, 'type', TYPES);
        select(box, 'side', x, 'side', [['left', 'left'], ['right', 'right']]);
        text(box, 'title', x, 'title');
        if (x.type === 'clock') text(box, 'time zone', x, 'tz', 'Australia/Sydney');
        if (x.type === 'text') area(box, 'text', function () { return x.text || ''; }, function (v) { x.text = v; });
        if (x.type === 'image') image(box, 'image', x, 'url');
        if (x.type === 'link') { text(box, 'button text', x, 'text'); text(box, 'link', x, 'url', 'https://'); }
      }, 'show');
      label(b, 'add a widget');
      var row = el('div', 'btns');
      TYPES.forEach(function (t) {
        btn(row, t[1], function () {
          S.cfg.widgets.push({ type: t[0], side: 'right', title: t[1], show: true, tz: 'Australia/Sydney', text: t[0] === 'link' ? 'open' : 'hello', url: '' });
          changed(true);
        });
      });
      b.appendChild(row);
    },

    stickers: function (b) {
      note(b, 'While the editor is open, drag stickers on the page to move them.');
      list(b, S.cfg.stickers, function (x) { return (x.kind === 'image' ? 'image' : x.value) + ' · ' + x.section; }, function (box, x) {
        if (x.kind === 'image') image(box, 'image', x, 'value'); else text(box, 'emoji or text', x, 'value');
        select(box, 'section', x, 'section', [['top', 'top'], ['info', 'profile'], ['projects', 'projects'], ['music', 'music']]);
        var r = el('div', 'row2');
        var a = el('div'), c = el('div'); num(a, 'size (px)', x, 'size'); num(c, 'tilt (°)', x, 'rotate');
        r.appendChild(a); r.appendChild(c); box.appendChild(r);
      });
      label(b, 'add a sticker');
      var row = el('div', 'btns');
      EMOJI.forEach(function (e) { btn(row, e, function () { addSticker({ kind: 'emoji', value: e, size: 60 }); }); });
      btn(row, 'image sticker', function () { addSticker({ kind: 'image', value: '', size: 120 }); });
      b.appendChild(row);
    },

    music: function (b) {
      var m = S.cfg.music;
      var st = S.lanyard;
      if (st === 'ok') {
        var sp = S.presence && S.presence.listening_to_spotify && S.presence.spotify;
        note(b, 'Discord is connected. ' + (sp ? 'Live now: ' + sp.song + ' by ' + sp.artist.replace(/;/g, ',') + '.' : 'You are not playing anything on Spotify right now, so the song below plays.'), 'ok');
      } else if (st === 'checking') note(b, 'Checking your Discord connection…');
      else {
        var n = note(b, 'Your live Discord profile and Spotify song are not connected yet. Join the Lanyard Discord server once and it starts within a minute: ', 'warn');
        var a = el('a', 'u', 'discord.gg/lanyard'); a.href = 'https://discord.gg/lanyard'; a.target = '_blank'; a.rel = 'noopener'; n.appendChild(a);
      }
      var reload = function () { S.updateMusic(true); };
      text(b, 'song or playlist when you are not listening (Spotify link)', m, 'fallback', 'https://open.spotify.com/track/…', function () { reload(); draw(); });
      var f = S.parseSpotify(m.fallback);
      if (m.fallback && !f) note(b, 'That doesn\'t look like a Spotify song, playlist or album link.', 'warn');
      else if (f && f.type !== 'track') note(b, 'Lyrics only show for a single song, not a ' + f.type + '.');
      text(b, 'song title (for lyrics, optional)', m, 'fallbackTitle', '', reload);
      text(b, 'artist (for lyrics, optional)', m, 'fallbackArtist', '', reload);
      check(b, 'show lyrics', m, 'showLyrics').addEventListener('change', reload);
      note(b, 'Visitors hear a 30 second preview unless they are logged in to Spotify in their browser. Browsers may need them to press play.');
      
    },

    banner: function (b) {
      var h = S.cfg.hero.media;
      select(b, 'top banner', h, 'type', [['video', 'video'], ['image', 'image or gif'], ['none', 'none']]);
      if (h.type !== 'none') image(b, h.type === 'video' ? 'video link (mp4)' : 'image link', h, 'url');
      if (h.type === 'video') image(b, 'video poster image', h, 'poster');
      var pb = S.cfg.profile.banner;
      select(b, 'profile card banner', pb, 'source', [['discord', 'live from Discord'], ['custom', 'my own image'], ['none', 'none']]);
      if (pb.source === 'custom') image(b, 'banner image', pb, 'url');
      var t = S.cfg.tab;
      text(b, 'tab title', t, 'title');
      check(b, 'use my Discord picture as the tab icon', t, 'useAvatar', true);
      if (!t.useAvatar) image(b, 'tab icon', t, 'icon', 'assets/icon.svg');
      text(b, 'credit text at the bottom', S.cfg, 'credit');
    },

    save: function (b) {
      note(b, S.draft ? 'You have edits that only this browser can see. Publish to show them to everyone.' : 'Everything you see is published.', S.draft ? 'warn' : 'ok');
      label(b, 'GitHub token (stays in this browser only)');
      var tok = el('input'); tok.type = 'password'; tok.value = getToken(); tok.placeholder = 'ghp_…';
      tok.oninput = function () { setToken(tok.value.trim(), rem.checked); };
      b.appendChild(tok);
      var rl = el('label', 'chk'), rem = el('input'); rem.type = 'checkbox'; rem.checked = !!localStorage.getItem(TOKEN);
      rem.onchange = function () { setToken(tok.value.trim(), rem.checked); };
      rl.appendChild(rem); rl.appendChild(document.createTextNode('remember on this device')); b.appendChild(rl);
      note(b, 'Make a classic token at github.com/settings/tokens with the "public_repo" scope, from the account that can edit ' + REPO + '. It is never saved in the site.');
      var out = el('div');
      var row = el('div', 'btns');
      btn(row, 'publish', function () { publish(out); }, 'pri');
      btn(row, 'download backup', exportJson);
      var imp = el('input'); imp.type = 'file'; imp.accept = 'application/json'; imp.hidden = true;
      imp.onchange = function () { importJson(imp.files[0]); };
      btn(row, 'import', function () { imp.click(); });
      btn(row, 'discard edits', function () {
        if (!confirm('Throw away your unpublished edits?')) return;
        S.cfg = S.clone(S.published); S.clearDraft(); S.renderAll(); S.updateMusic(true); S.startLanyard(); draw();
      });
      btn(row, 'lock editor', function () { sessionStorage.removeItem(UNLOCK); closeEditor(); });
      b.appendChild(row); b.appendChild(imp); b.appendChild(out);
    }
  };

  /* ---------- stickers on the page ---------- */
  function addSticker(s) {
    var sec = ['top', 'info', 'projects', 'music'].filter(function (id) { var r = document.getElementById(id).getBoundingClientRect(); return r.top < innerHeight / 2 && r.bottom > innerHeight / 2; })[0] || 'top';
    s.section = sec; s.x = 8 + Math.random() * 20; s.y = 15 + Math.random() * 30; s.rotate = Math.round(Math.random() * 30 - 15);
    S.cfg.stickers.push(s); changed(true);
  }
  function bindStickers() {
    document.querySelectorAll('.stk').forEach(function (n) {
      if (n.dataset.bound) return; n.dataset.bound = '1'; n.style.touchAction = 'none';
      n.addEventListener('pointerdown', function (e) {
        if (!S.editing) return;
        e.preventDefault(); n.setPointerCapture(e.pointerId); n.classList.add('drag');
        var box = n.parentNode.getBoundingClientRect(), r = n.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
        function move(ev) {
          n.style.left = ((ev.clientX - dx - box.left) / box.width * 100) + '%';
          n.style.top = ((ev.clientY - dy - box.top) / box.height * 100) + '%';
        }
        function up() {
          n.classList.remove('drag'); n.removeEventListener('pointermove', move); n.removeEventListener('pointerup', up);
          var s = S.cfg.stickers[+n.dataset.i];
          if (s) { s.x = Math.round(parseFloat(n.style.left) * 10) / 10; s.y = Math.round(parseFloat(n.style.top) * 10) / 10; S.saveDraft(); }
        }
        n.addEventListener('pointermove', move); n.addEventListener('pointerup', up);
      });
    });
  }
  S.onStickers = bindStickers;
  S.onStatus = function () { if (!ed.hidden && tab === 'music') draw(); };

  /* ---------- saving ---------- */
  function getToken() { return localStorage.getItem(TOKEN) || sessionStorage.getItem(TOKEN) || ''; }
  function setToken(v, remember) {
    localStorage.removeItem(TOKEN); sessionStorage.removeItem(TOKEN);
    if (v) (remember ? localStorage : sessionStorage).setItem(TOKEN, v);
  }
  function b64(str) { return btoa(unescape(encodeURIComponent(str))); }
  function gh(path, method, body) {
    var t = getToken();
    if (!t) return Promise.reject(new Error('Add your GitHub token in "save + publish" first.'));
    return fetch('https://api.github.com/repos/' + REPO + '/contents/' + path + (method === 'GET' ? '?ref=' + BRANCH : ''), {
      method: method, headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json' }, body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 404 && method === 'GET') return null;
      if (r.status === 401) throw new Error('GitHub did not accept that token.');
      if (r.status === 403 || r.status === 404) throw new Error('That token cannot write to ' + REPO + '. It needs the public_repo scope on an account that can edit it.');
      if (!r.ok) throw new Error('GitHub said ' + r.status + '.');
      return r.json();
    });
  }
  function publish(out) {
    out.textContent = ''; var n = note(out, 'Publishing…');
    var json = JSON.stringify(S.cfg, null, 2) + '\n';
    gh('site.json', 'GET').then(function (cur) {
      return gh('site.json', 'PUT', { message: 'Update site from the editor', content: b64(json), branch: BRANCH, sha: cur && cur.sha });
    }).then(function () {
      S.published = S.clone(S.cfg); S.clearDraft();
      n.className = 'note ok'; n.textContent = 'Published. Everyone sees it within a minute or two.';
    }).catch(function (e) { n.className = 'note warn'; n.textContent = e.message; });
  }
  function uploadFile(file) {
    if (getToken()) {
      if (file.size > 20 * 1024 * 1024) return Promise.reject(new Error('That file is over 20 MB.'));
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onload = function () {
          var name = Date.now() + '-' + file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60);
          var path = 'assets/uploads/' + name;
          gh(path, 'PUT', { message: 'Upload ' + name + ' from the editor', content: String(fr.result).split(',')[1], branch: BRANCH })
            .then(function () { res(path); }).catch(rej);
        };
        fr.onerror = function () { rej(new Error('Could not read that file.')); };
        fr.readAsDataURL(file);
      });
    }
    if (file.size > 400 * 1024 || !/^image\//.test(file.type)) return Promise.reject(new Error('Add your GitHub token in "save + publish" to upload this, or paste a link to it instead.'));
    return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.readAsDataURL(file); });
  }
  function exportJson() {
    var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S.cfg, null, 2)], { type: 'application/json' }));
    a.download = 'site.json'; document.body.appendChild(a); a.click(); a.remove();
  }
  function importJson(file) {
    if (!file) return;
    file.text().then(function (t) { S.cfg = S.merge(S.DEFAULTS, JSON.parse(t)); changed(true); S.updateMusic(true); S.startLanyard(); })
      .catch(function () { alert('That file is not a valid site.json.'); });
  }

})();
