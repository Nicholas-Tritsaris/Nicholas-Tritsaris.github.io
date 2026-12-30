/* xxt3ny site: loads site.json, follows Discord + Spotify live through Lanyard, shows synced lyrics from lrclib. */
(function () {
  'use strict';

  var DRAFT_KEY = 'xxt3ny-draft';
  var FONTS = ['Montserrat', 'Inter', 'Poppins', 'Outfit', 'Space Grotesk', 'DM Sans', 'Sora', 'JetBrains Mono', 'Playfair Display'];

  var S = window.Site = {
    cfg: null, published: null, draft: false, editing: false,
    presence: null, profile: null, lanyard: 'checking',
    fonts: FONTS, DRAFT_KEY: DRAFT_KEY
  };

  /* ---------- small helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function merge(base, over) {
    var out = clone(base);
    if (!isObj(over)) return out;
    Object.keys(over).forEach(function (k) {
      out[k] = isObj(out[k]) && isObj(over[k]) ? merge(out[k], over[k]) : clone(over[k]);
    });
    return out;
  }
  // only http(s), protocol-relative, plain relative paths, or small inline images
  function safeUrl(u, allowData) {
    if (!u) return '';
    u = String(u).trim();
    if (/^https?:\/\//i.test(u) || /^\/\//.test(u) || /^[\w][\w.\-\/%]*$/.test(u) || /^mailto:[^\s<>"]+$/i.test(u)) return u;
    if (allowData && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(u)) return u;
    return '';
  }
  function iconClass(s) { return String(s || '').replace(/[^\w\- ]/g, '').trim() || 'fa-solid fa-link'; }
  function fmt(ms) { var t = Math.max(0, Math.floor((ms || 0) / 1000)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function rich(text, parent) {
    var re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g, last = 0, m;
    text = String(text || '');
    while ((m = re.exec(text))) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      if (m[1]) {
        var u = safeUrl(m[2]);
        if (u) { var a = el('a', 'u', m[1]); a.href = u; a.target = '_blank'; a.rel = 'noopener'; parent.appendChild(a); }
        else parent.appendChild(document.createTextNode(m[0]));
      } else parent.appendChild(el('b', null, m[3]));
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }
  S.safeUrl = safeUrl; S.el = el; S.clone = clone; S.merge = merge;

  /* ---------- config ---------- */
  var DEFAULTS = {
    discordId: '944509871208943676',
    tab: { title: 'TEHb', icon: 'assets/icon.svg', useAvatar: false },
    theme: { bg: '#ffffff', card: '#ffffff', ink: '#0b0b0b', soft: '#3a3a3a', mute: '#8a8a8a', line: '#e4e4e4', accent: '#0b0b0b', font: 'Montserrat', grayscale: true, cursor: true },
    hero: { enterText: 'click to enter', words: ['tehb'], media: { type: 'video', url: 'assets/bg.mp4', poster: 'assets/bg-poster.jpg' }, scrollText: 'scroll for information' },
    profile: { name: 'TEHb', useDiscordName: false, showHandle: true, tagline: '', location: '', avatar: { source: 'discord', url: 'assets/avatar.jpg' },
      decoration: { source: 'discord', url: '' }, showStatus: true, showCustomStatus: true, banner: { source: 'discord', url: '' }, bio: [] },
    badges: [], connections: [], projectsTitle: '', projects: [], widgets: [], stickers: [],
    music: { fallback: '', fallbackTitle: '', fallbackArtist: '', showLyrics: true },
    credit: 'designed by hail codax!'
  };
  S.DEFAULTS = DEFAULTS;

  S.saveDraft = function () {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(S.cfg)); S.draft = true; } catch (e) {}
    $('#draftpill').hidden = false;
  };
  S.clearDraft = function () {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    S.draft = false; $('#draftpill').hidden = true;
  };

  function loadConfig() {
    return fetch('site.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (pub) {
        S.published = merge(DEFAULTS, pub);
        var d = null;
        try { d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) {}
        // a draft from before projects existed must not blank them when it is published
        if (d && !d.projects) { d.projects = S.published.projects; d.projectsTitle = S.published.projectsTitle; }
        S.cfg = d ? merge(DEFAULTS, d) : clone(S.published);
        S.draft = !!d;
        $('#draftpill').hidden = !S.draft;
      });
  }

  /* ---------- Discord data ---------- */
  function user() { return S.presence && S.presence.discord_user; }
  function avatarUrl(size) {
    var u = user(); if (!u || !u.avatar) return '';
    return 'https://cdn.discordapp.com/avatars/' + u.id + '/' + u.avatar + (u.avatar.indexOf('a_') === 0 ? '.gif' : '.png') + '?size=' + (size || 256);
  }
  S.avatarUrl = avatarUrl;
  function decoUrl() {
    var u = user(), d = u && u.avatar_decoration_data;
    return d && d.asset ? 'https://cdn.discordapp.com/avatar-decoration-presets/' + d.asset + '.png?size=240&passthrough=true' : '';
  }
  function bannerUrl() {
    var p = S.profile && S.profile.user;
    if (!p || !p.banner) return '';
    return 'https://cdn.discordapp.com/banners/' + p.id + '/' + p.banner + (p.banner.indexOf('a_') === 0 ? '.gif' : '.png') + '?size=1024';
  }

  var ws, hb, wsTimer;
  function startLanyard() {
    var id = S.cfg.discordId;
    if (ws) { try { ws.onclose = null; ws.close(); } catch (e) {} }
    clearInterval(hb); clearTimeout(wsTimer);
    S.presence = null; S.lanyard = 'checking';
    fetch('https://api.lanyard.rest/v1/users/' + encodeURIComponent(id))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.success) { S.lanyard = 'ok'; onPresence(j.data); }
        else S.lanyard = (j && j.error && j.error.code) || 'missing';
        if (S.onStatus) S.onStatus();
      }).catch(function () { S.lanyard = 'offline'; if (S.onStatus) S.onStatus(); });
    openSocket(id);
    fetchProfile(id);
  }
  S.startLanyard = startLanyard;

  function openSocket(id) {
    try { ws = new WebSocket('wss://api.lanyard.rest/socket'); } catch (e) { return; }
    ws.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.op === 1) {
        clearInterval(hb);
        hb = setInterval(function () { if (ws.readyState === 1) ws.send(JSON.stringify({ op: 3 })); }, m.d.heartbeat_interval);
        ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: id } }));
      } else if (m.op === 0 && (m.t === 'INIT_STATE' || m.t === 'PRESENCE_UPDATE') && m.d && m.d.discord_user) {
        S.lanyard = 'ok'; onPresence(m.d);
      }
    };
    ws.onclose = function () { clearInterval(hb); wsTimer = setTimeout(function () { openSocket(id); }, 5000); };
  }

  function fetchProfile(id) {
    fetch('https://dcdn.dstn.to/profile/' + encodeURIComponent(id))
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.user) { S.profile = j; renderProfile(); renderTab(); } })
      .catch(function () {});
  }
  setInterval(function () { if (S.cfg) fetchProfile(S.cfg.discordId); }, 10 * 60 * 1000);

  function onPresence(d) {
    S.presence = d;
    renderProfile(); renderTab(); renderWidgets(); updateMusic();
    if (S.onStatus) S.onStatus();
  }

  /* ---------- rendering ---------- */
  var loadedFont = 'Montserrat';
  function applyTheme() {
    var t = S.cfg.theme, root = document.documentElement.style;
    ['bg', 'card', 'ink', 'soft', 'mute', 'line', 'accent'].forEach(function (k) { if (/^#[0-9a-f]{3,8}$/i.test(t[k] || '')) root.setProperty('--' + k, t[k]); });
    var f = FONTS.indexOf(t.font) >= 0 ? t.font : 'Montserrat';
    if (f !== loadedFont) {
      $('#fontlink').href = 'https://fonts.googleapis.com/css2?family=' + f.replace(/ /g, '+') + ':wght@400;500;600;700;800&display=swap';
      loadedFont = f;
    }
    root.setProperty('--font', "'" + f + "'");
    document.body.classList.toggle('gray', !!t.grayscale);
    document.body.classList.toggle('cursor', !!t.cursor);
    var meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = t.bg;
  }

  function renderTab() {
    var c = S.cfg.tab;
    document.title = c.title || 'TEHb';
    var icon = (c.useAvatar && avatarUrl(64)) || safeUrl(c.icon, true) || 'assets/icon.svg';
    var link = $('#favicon');
    if (link.getAttribute('href') !== icon) {
      link.removeAttribute('type');
      link.href = icon;
    }
  }

  var heroKey = '';
  function renderHero() {
    var h = S.cfg.hero;
    $('#enterText').textContent = h.enterText || 'click to enter';
    $('#scrollText').textContent = h.scrollText || '';
    var m = h.media || {}, key = m.type + '|' + m.url + '|' + m.poster, box = $('#heroMedia');
    if (key === heroKey) return;
    heroKey = key; box.textContent = '';
    var url = safeUrl(m.url, true);
    if (m.type === 'video' && url) {
      var v = el('video'); v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
      if (safeUrl(m.poster)) v.poster = safeUrl(m.poster);
      v.src = url; box.appendChild(v);
      if (started) v.play().catch(function () {});
    } else if (m.type === 'image' && url) {
      var i = el('img'); i.src = url; i.alt = ''; box.appendChild(i);
    }
  }

  function renderProfile() {
    var p = S.cfg.profile, u = user();
    var name = (p.useDiscordName && u && (u.global_name || u.username)) || p.name || '';
    $('#name').textContent = name;
    var handle = $('#handle');
    handle.hidden = !(p.showHandle && u && u.username);
    if (!handle.hidden) handle.textContent = '@' + u.username;
    $('#tagline').textContent = p.tagline || '';
    $('#tagline').hidden = !p.tagline;

    // avatar + decoration + status
    var pfp = $('#pfp'), want = (p.avatar.source === 'discord' && avatarUrl(256)) || safeUrl(p.avatar.url, true) || 'assets/avatar.jpg';
    if (pfp.getAttribute('src') !== want) pfp.src = want;
    pfp.alt = name;
    var deco = $('#deco'), du = p.decoration.source === 'discord' ? decoUrl() : p.decoration.source === 'custom' ? safeUrl(p.decoration.url, true) : '';
    deco.hidden = !du; if (du && deco.getAttribute('src') !== du) deco.src = du;
    var dot = $('#sdot'), st = S.presence && S.presence.discord_status;
    dot.hidden = !(p.showStatus && st);
    dot.className = 'sdot ' + (st || ''); dot.title = st || '';

    // custom status
    var cs = $('#cstatus'), act = S.presence && (S.presence.activities || []).filter(function (a) { return a.type === 4; })[0];
    cs.textContent = '';
    if (p.showCustomStatus && act && (act.state || act.emoji)) {
      if (act.emoji) {
        if (act.emoji.id) { var ei = el('img'); ei.alt = act.emoji.name || ''; ei.src = 'https://cdn.discordapp.com/emojis/' + act.emoji.id + (act.emoji.animated ? '.gif' : '.png') + '?size=32'; cs.appendChild(ei); }
        else cs.appendChild(el('span', null, act.emoji.name));
      }
      if (act.state) cs.appendChild(el('span', null, act.state));
      cs.hidden = false;
    } else cs.hidden = true;

    // badges
    var bx = $('#badges'); bx.textContent = '';
    (S.cfg.badges || []).forEach(function (b) {
      if (!b.show) return;
      var i = el('i', iconClass(b.icon)); i.style.color = /^#[0-9a-f]{3,8}$/i.test(b.color || '') ? b.color : '';
      i.setAttribute('data-tip', b.label || ''); i.setAttribute('aria-label', b.label || ''); i.setAttribute('role', 'img');
      bx.appendChild(i);
    });

    // location + connections
    var meta = $('#meta'); meta.textContent = '';
    if (p.location) { var loc = el('span'); loc.appendChild(el('i', 'fa-solid fa-location-dot')); loc.appendChild(document.createTextNode(p.location)); meta.appendChild(loc); }
    (S.cfg.connections || []).forEach(function (c) {
      var url = safeUrl(c.url); if (!c.show || !url) return;
      var a = el('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.appendChild(el('i', iconClass(c.icon))); a.appendChild(document.createTextNode(c.label || ''));
      meta.appendChild(a);
    });

    // bio
    var bio = $('#bio'); bio.textContent = '';
    (p.bio || []).forEach(function (t) { if (!String(t).trim()) return; var para = el('p'); rich(t, para); bio.appendChild(para); });

    // banner on the card
    var pb = $('#pbanner'), b = p.banner || {}, src = '', color = '';
    if (b.source === 'discord') { src = bannerUrl(); color = S.profile && S.profile.user && S.profile.user.banner_color; }
    else if (b.source === 'custom') src = safeUrl(b.url, true);
    var key = src || color || '';
    if (pb.dataset.k !== key) {
      pb.dataset.k = key; pb.textContent = '';
      if (src) { var im = el('img'); im.alt = ''; im.src = src; pb.appendChild(im); }
      else if (color) { var f = el('div', 'fill'); f.style.background = color; pb.appendChild(f); }
    }
    pb.classList.toggle('on', !!key);
  }

  function renderProjects() {
    var box = $('#projs'), n = 0; box.textContent = '';
    $('#projTitle').textContent = S.cfg.projectsTitle || 'projects';
    (S.cfg.projects || []).forEach(function (p) {
      if (!p.show || !p.name) return;
      var c = el('article', 'card proj r'); c.style.setProperty('--i', ++n);
      var top = el('div', 'ptop'), ic = el('i', iconClass(p.icon || 'fa-solid fa-code')); ic.setAttribute('aria-hidden', 'true'); top.appendChild(ic);
      if (p.status) top.appendChild(el('span', 'pstat', p.status));
      c.appendChild(top); c.appendChild(el('h3', null, p.name));
      var t = el('p'); rich(p.text, t); c.appendChild(t);
      var links = el('div', 'plinks');
      [[p.url, 'open', 'fa-solid fa-arrow-up-right-from-square'], [p.code, 'code', 'fa-brands fa-github']].forEach(function (l) {
        var u = safeUrl(l[0]); if (!u) return;
        var a = el('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', l[1] + ': ' + p.name);
        a.appendChild(el('i', l[2])); a.appendChild(document.createTextNode(l[1])); links.appendChild(a);
      });
      if (links.children.length) c.appendChild(links);
      box.appendChild(c);
    });
    $('#projects').hidden = $('#projDot').hidden = !n;
  }

  function widget(w) {
    var box = el('div', 'wid');
    if (w.title) box.appendChild(el('h3', null, w.title));
    if (w.type === 'clock') {
      var big = el('div', 'big'); big.setAttribute('data-tz', w.tz || 'Australia/Sydney'); box.appendChild(big);
      var sm = el('div', 'small'); sm.setAttribute('data-tzdate', w.tz || 'Australia/Sydney'); box.appendChild(sm);
    } else if (w.type === 'discord') {
      var u = user(), st = (S.presence && S.presence.discord_status) || 'offline';
      var row = el('div', 'drow');
      var img = el('img'); img.alt = ''; img.src = avatarUrl(64) || safeUrl(S.cfg.profile.avatar.url) || 'assets/avatar.jpg'; row.appendChild(img);
      var tx = el('div');
      tx.appendChild(el('div', null, u ? (u.global_name || u.username) : (S.cfg.profile.name || '')));
      var s = el('div', 'small'); var d = el('span', 'dot ' + st); s.appendChild(d); s.appendChild(document.createTextNode({ online: 'online', idle: 'idle', dnd: 'do not disturb', offline: 'offline' }[st] || st)); tx.appendChild(s);
      row.appendChild(tx); box.appendChild(row);
      var game = S.presence && (S.presence.activities || []).filter(function (a) { return a.type === 0 || a.type === 1 || a.type === 3; })[0];
      if (game) { var g = el('p', 'small', (game.type === 3 ? 'watching ' : 'playing ') + game.name + (game.details ? ' · ' + game.details : '')); g.style.marginTop = '10px'; box.appendChild(g); }
    } else if (w.type === 'spotify') {
      var sp = S.presence && S.presence.listening_to_spotify && S.presence.spotify;
      if (sp) { box.appendChild(el('p', null, sp.song)); box.appendChild(el('div', 'small', sp.artist.replace(/;/g, ','))); }
      else if (M.title) { box.appendChild(el('p', null, M.title)); box.appendChild(el('div', 'small', 'on repeat')); }
      else box.appendChild(el('p', 'small', 'not listening to anything'));
    } else if (w.type === 'image') {
      var iu = safeUrl(w.url, true); if (iu) { var ii = el('img', 'full'); ii.src = iu; ii.alt = w.title || ''; box.appendChild(ii); }
    } else if (w.type === 'link') {
      var lu = safeUrl(w.url); if (lu) { var a = el('a', 'btn', w.text || 'open'); a.href = lu; a.target = '_blank'; a.rel = 'noopener'; box.appendChild(a); }
    } else {
      var p = el('p'); rich(w.text || '', p); box.appendChild(p);
    }
    return box;
  }
  function renderWidgets() {
    var L = $('#sideL'), R = $('#sideR'); L.textContent = ''; R.textContent = '';
    var li = 0, ri = 0;
    (S.cfg.widgets || []).forEach(function (w) {
      if (!w.show) return;
      var box = widget(w), side = w.side === 'right' ? R : L;
      box.style.setProperty('--i', side === R ? ++ri + 1 : ++li + 1);
      side.appendChild(box);
    });
    var lay = $('#layout');
    lay.classList.toggle('l', L.children.length > 0);
    lay.classList.toggle('rr', R.children.length > 0);
    tickClocks();
  }
  function tickClocks() {
    document.querySelectorAll('[data-tz]').forEach(function (n) {
      try { n.textContent = new Date().toLocaleTimeString('en-AU', { timeZone: n.getAttribute('data-tz'), hour: 'numeric', minute: '2-digit', second: '2-digit' }); } catch (e) { n.textContent = '--'; }
    });
    document.querySelectorAll('[data-tzdate]').forEach(function (n) {
      try { n.textContent = new Date().toLocaleDateString('en-AU', { timeZone: n.getAttribute('data-tzdate'), weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) {}
    });
  }
  setInterval(tickClocks, 1000);

  function renderStickers() {
    document.querySelectorAll('.stickers').forEach(function (c) { c.textContent = ''; });
    (S.cfg.stickers || []).forEach(function (s, i) {
      var box = document.querySelector('.stickers[data-sec="' + (s.section || 'top') + '"]'); if (!box) return;
      var n = el('div', 'stk'); n.dataset.i = i;
      n.style.left = (+s.x || 0) + '%'; n.style.top = (+s.y || 0) + '%';
      n.style.width = (+s.size || 80) + 'px'; n.style.rotate = (+s.rotate || 0) + 'deg';
      n.style.setProperty('--d', (-i * 1.3) + 's');
      if (s.kind === 'image') { var u = safeUrl(s.value, true); if (!u) return; var im = el('img'); im.src = u; im.alt = ''; im.draggable = false; n.appendChild(im); }
      else { n.textContent = s.value || '⭐'; n.style.fontSize = (+s.size || 80) * 0.8 + 'px'; n.style.width = 'auto'; }
      box.appendChild(n);
    });
    if (S.onStickers) S.onStickers();
  }

  function renderCredit() { $('#credit').textContent = S.cfg.credit || 'designed by hail codax!'; }

  S.renderAll = function () {
    applyTheme(); renderTab(); renderHero(); renderProfile(); renderProjects(); renderWidgets(); renderStickers(); renderCredit();
  };

  /* ---------- music + lyrics ---------- */
  var M = S.music = { mode: '', ctrl: null, apiLoaded: false, uri: '', pos: 0, at: 0, paused: true, dur: 0, key: '', lines: [], synced: false, idx: -1, title: '', wantPlay: false, liveId: '' };

  function parseSpotify(link) {
    var m = String(link || '').match(/(track|playlist|album|episode|artist)[\/:]([A-Za-z0-9]{10,})/);
    return m ? { type: m[1], id: m[2], uri: 'spotify:' + m[1] + ':' + m[2] } : null;
  }
  S.parseSpotify = parseSpotify;

  function setLabel(t, playing) { $('#plabel').textContent = t; $('#player').classList.toggle('playing', !!playing); }

  function updateMusic() {
    if (!S.cfg) return;
    var sp = S.presence && S.presence.listening_to_spotify && S.presence.spotify;
    if (sp) showLive(sp); else showFallback();
  }
  S.updateMusic = function (reload) { if (reload) { M.key = ''; M.liveId = ''; } updateMusic(); };

  function showLive(sp) {
    M.mode = 'live';
    $('#live').hidden = false; $('#embed').hidden = true; $('#idle').hidden = true;
    if (M.ctrl && !M.paused) { try { M.ctrl.pause(); } catch (e) {} }
    setLabel('listening on spotify', true);
    $('#song').textContent = sp.song; $('#artist').textContent = (sp.artist || '').replace(/;/g, ',');
    var img = $('#coverImg'); if (sp.album_art_url && img.getAttribute('src') !== sp.album_art_url) img.src = sp.album_art_url;
    $('#cover').href = sp.track_id ? 'https://open.spotify.com/track/' + sp.track_id : 'https://open.spotify.com';
    var dur = sp.timestamps ? sp.timestamps.end - sp.timestamps.start : 0;
    $('#dur').textContent = fmt(dur);
    if (M.liveId !== sp.track_id) {
      M.liveId = sp.track_id;
      loadLyrics('live:' + sp.track_id, sp.song, sp.artist, sp.album, dur / 1000);
    }
  }

  function showFallback() {
    M.liveId = '';
    $('#live').hidden = true;
    var f = parseSpotify(S.cfg.music.fallback);
    if (!f) {
      M.mode = 'idle'; $('#embed').hidden = true; $('#idle').hidden = false; setLabel('not listening to anything', false);
      $('#lyricsBox').hidden = true; M.key = '';
      return;
    }
    M.mode = 'fallback'; $('#idle').hidden = true; $('#embed').hidden = false;
    setLabel(M.paused ? 'on repeat' : 'playing now', !M.paused);
    ensureEmbed(f);
    if (f.type === 'track') {
      var key = 'fb:' + f.id + '|' + S.cfg.music.fallbackTitle + '|' + S.cfg.music.fallbackArtist;
      if (M.key !== key) {
        if (S.cfg.music.fallbackTitle) { M.title = S.cfg.music.fallbackTitle; loadLyrics(key, S.cfg.music.fallbackTitle, S.cfg.music.fallbackArtist, '', 0); }
        else {
          M.key = key; setLyricsNote('finding lyrics…');
          fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent('https://open.spotify.com/track/' + f.id))
            .then(function (r) { return r.json(); })
            .then(function (j) { if (M.key === key && j && j.title) { M.title = j.title; M.key = ''; loadLyrics(key, j.title, S.cfg.music.fallbackArtist, '', 0); renderWidgets(); } else throw 0; })
            .catch(function () { if (M.key === key) setLyricsNote('add the song title in the editor to show lyrics'); });
        }
      }
    } else { $('#lyricsBox').hidden = true; M.key = ''; M.title = ''; }
  }

  function ensureEmbed(f) {
    if (M.uri === f.uri && M.ctrl) return;
    if (M.ctrl) { M.uri = f.uri; M.ctrl.loadUri(f.uri); return; }
    M.uri = f.uri;
    if (!M.apiLoaded) {
      M.apiLoaded = true;
      window.onSpotifyIframeApiReady = function (api) {
        var holder = $('#spEmbed');
        api.createController(holder, { uri: M.uri, width: '100%', height: 152 }, function (ctrl) {
          M.ctrl = ctrl;
          ctrl.addListener('playback_update', function (e) {
            var d = e && e.data; if (!d) return;
            M.pos = d.position || 0; M.at = performance.now(); M.paused = !!d.isPaused; M.dur = d.duration || 0;
            if (M.mode === 'fallback') setLabel(M.paused ? 'on repeat' : 'playing now', !M.paused);
          });
          ctrl.addListener('ready', function () { if (M.wantPlay && M.mode === 'fallback') { M.wantPlay = false; try { ctrl.play(); } catch (e) {} } });
        });
      };
      var s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.async = true; document.body.appendChild(s);
    }
  }

  function position() {
    if (M.mode === 'live') {
      var sp = S.presence && S.presence.spotify;
      return sp && sp.timestamps ? Date.now() - sp.timestamps.start : 0;
    }
    return M.paused ? M.pos : M.pos + (performance.now() - M.at);
  }

  var lyricCache = {};
  function setLyricsNote(t) {
    var box = $('#lyricsBox'), ol = $('#lyrics');
    box.hidden = !S.cfg.music.showLyrics; box.classList.remove('plain');
    ol.textContent = ''; ol.style.transform = '';
    var li = el('li', 'note cur', t); ol.appendChild(li);
    M.lines = []; M.synced = false; M.idx = -1;
    requestAnimationFrame(function () { center(li); });
  }
  function parseLrc(txt) {
    var out = [];
    String(txt || '').split('\n').forEach(function (line) {
      var tags = line.match(/\[(\d+):(\d+(?:\.\d+)?)\]/g); if (!tags) return;
      var text = line.replace(/\[[^\]]*\]/g, '').trim();
      tags.forEach(function (t) { var m = t.match(/\[(\d+):(\d+(?:\.\d+)?)\]/); out.push({ t: +m[1] * 60 + parseFloat(m[2]), text: text }); });
    });
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function q(o) { return Object.keys(o).filter(function (k) { return o[k]; }).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); }
  function fetchLyrics(title, artist, album, dur) {
    var a = String(artist || '').split(/;|,| & | feat\.? /i)[0].trim();
    var get = a ? fetch('https://lrclib.net/api/get?' + q({ track_name: title, artist_name: a, album_name: album, duration: dur ? Math.round(dur) : '' }))
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }) : Promise.resolve(null);
    return get.then(function (j) {
      if (j && (j.syncedLyrics || j.plainLyrics || j.instrumental)) return j;
      return fetch('https://lrclib.net/api/search?' + q({ track_name: title, artist_name: a }))
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (list) {
          list = list || [];
          if (!list.length && a) return fetch('https://lrclib.net/api/search?' + q({ q: title + ' ' + a })).then(function (r) { return r.ok ? r.json() : []; });
          return list;
        })
        .then(function (list) {
          list = (list || []).filter(function (x) { return x.syncedLyrics || x.plainLyrics; });
          if (dur) list.sort(function (x, y) { return Math.abs((x.duration || 0) - dur) - Math.abs((y.duration || 0) - dur); });
          var synced = list.filter(function (x) { return x.syncedLyrics && (!dur || Math.abs((x.duration || 0) - dur) < 4); })[0];
          return synced || list[0] || null;
        }).catch(function () { return null; });
    });
  }
  function loadLyrics(key, title, artist, album, dur) {
    if (!S.cfg.music.showLyrics) { $('#lyricsBox').hidden = true; M.key = key; return; }
    M.key = key;
    if (lyricCache[key]) return showLyrics(lyricCache[key]);
    setLyricsNote('finding lyrics…');
    fetchLyrics(title, artist, album, dur).then(function (j) {
      lyricCache[key] = j || { none: true };
      if (M.key === key) showLyrics(lyricCache[key]);
    });
  }
  function showLyrics(j) {
    if (j.none) return setLyricsNote('no lyrics found for this one');
    if (j.instrumental && !j.syncedLyrics && !j.plainLyrics) return setLyricsNote('♪ instrumental ♪');
    var box = $('#lyricsBox'), ol = $('#lyrics');
    box.hidden = false; ol.textContent = ''; ol.style.transform = ''; M.idx = -1;
    if (j.syncedLyrics) {
      M.lines = parseLrc(j.syncedLyrics); M.synced = true; box.classList.remove('plain');
      M.lines.forEach(function (l, i) {
        var li = el('li'); li.appendChild(el('span', null, l.text || '♪')); li.dataset.i = i;
        if (M.mode === 'fallback') li.classList.add('seekable');
        ol.appendChild(li);
      });
    } else {
      M.lines = []; M.synced = false; box.classList.add('plain');
      String(j.plainLyrics).split('\n').forEach(function (t) { ol.appendChild(el('li', null, t || ' ')); });
    }
  }
  function center(li) {
    var box = $('#lyricsBox'), ol = $('#lyrics');
    if (!li || box.hidden) return;
    var off = li.offsetTop + li.offsetHeight / 2 - box.clientHeight / 2;
    ol.style.transform = 'translateY(' + (-off) + 'px)';
  }
  $('#lyrics').addEventListener('click', function (e) {
    var li = e.target.closest('li.seekable'); if (!li || !M.ctrl || M.mode !== 'fallback') return;
    var l = M.lines[+li.dataset.i]; if (l) { try { M.ctrl.seek(l.t); if (M.paused) M.ctrl.resume(); } catch (x) {} }
  });

  var lastBar = 0;
  function frame(now) {
    if (M.mode === 'live' && now - lastBar > 400) {
      lastBar = now;
      var sp = S.presence && S.presence.spotify, p = position();
      if (sp && sp.timestamps) {
        var dur = sp.timestamps.end - sp.timestamps.start;
        $('#cur').textContent = fmt(Math.min(p, dur));
        $('#bar').style.width = Math.min(100, p / (dur || 1) * 100) + '%';
      }
    }
    if (M.synced && M.lines.length && !$('#lyricsBox').hidden) {
      var t = position() / 1000 + 0.25, i = -1;
      for (var k = 0; k < M.lines.length; k++) { if (M.lines[k].t <= t) i = k; else break; }
      if (i !== M.idx) {
        M.idx = i;
        var lis = $('#lyrics').children;
        for (var n = 0; n < lis.length; n++) {
          lis[n].classList.toggle('cur', n === i);
          lis[n].classList.toggle('near', Math.abs(n - i) === 1);
        }
        center(lis[Math.max(0, i)]);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.addEventListener('resize', function () { var lis = $('#lyrics').children; center(lis[Math.max(0, M.idx)]); });

  /* ---------- scrolling + motion ---------- */
  var snap = $('#snap'), secs = Array.prototype.slice.call(document.querySelectorAll('.sec')), dots = document.querySelectorAll('.dots button');
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { document.getElementById(b.dataset.go).scrollIntoView({ behavior: 'smooth' }); });
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting && en.intersectionRatio > 0.3) {
        en.target.classList.add('in');
        if (en.target.id === 'info') setTimeout(function () { card.classList.add('done'); }, 1400);
        var idx = secs.indexOf(en.target);
        dots.forEach(function (d, n) { d.classList.toggle('on', n === idx); });
      }
    });
  }, { root: snap, threshold: [0.3, 0.6] });
  secs.forEach(function (s) { io.observe(s); });
  document.querySelectorAll('.r').forEach(function (n, i) { n.style.setProperty('--i', i % 3); });

  // hero drifts back and blurs as you leave it
  var hero = $('#hero'), ticking = false;
  snap.addEventListener('scroll', function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var p = Math.min(1, snap.scrollTop / (snap.clientHeight || 1));
      hero.style.transform = 'translateY(' + (p * -60) + 'px) scale(' + (1 - p * 0.08) + ')';
      hero.style.opacity = String(1 - p * 0.9);
      hero.style.filter = p > 0.02 ? 'blur(' + (p * 6).toFixed(2) + 'px)' : '';
    });
  }, { passive: true });

  // gentle 3D tilt on the profile card
  var card = $('#profileCard');
  if (window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    card.addEventListener('mousemove', function (e) {
      var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = 'perspective(1200px) rotateX(' + (-y * 3) + 'deg) rotateY(' + (x * 3) + 'deg)';
    });
    card.addEventListener('mouseleave', function () { card.style.transform = ''; });
  }

  /* ---------- typewriter + enter ---------- */
  var started = false;
  function typewriter() {
    var out = $('#type'), w = 0, i = 0, dir = 1;
    (function step() {
      var words = (S.cfg.hero.words || []).filter(Boolean); if (!words.length) words = [''];
      var word = words[w % words.length];
      i += dir; out.textContent = word.slice(0, Math.max(0, i));
      if (dir > 0 && i >= word.length) { dir = -1; return setTimeout(step, 2400); }
      if (dir < 0 && i <= 0) { dir = 1; w = (w + 1) % words.length; return setTimeout(step, 450); }
      setTimeout(step, dir > 0 ? 130 : 60);
    })();
  }
  var enter = $('#enter');
  enter.addEventListener('click', function () {
    if (started) return; started = true;
    enter.classList.add('gone');
    var v = $('#heroMedia video'); if (v) v.play().catch(function () {});
    secs[0].classList.add('in');
    typewriter();
    if (M.mode === 'fallback') { if (M.ctrl) { try { M.ctrl.play(); } catch (e) {} } else M.wantPlay = true; }
  });

  /* ---------- go ---------- */
  loadConfig().then(function () {
    S.renderAll();
    updateMusic();
    startLanyard();
    document.dispatchEvent(new Event('site:ready'));
  });
})();
