(() => {
const TURN = 30, PLACE = 90, GRACE = 20000;
const app = document.getElementById('app'), header = document.querySelector('header'), modalBox = document.getElementById('modal');
const cfg = window.FIREBASE_CONFIG || {};
const online = !!(cfg.apiKey && cfg.databaseURL && window.firebase);
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let db, auth, user = null, offset = 0;
let page = 'home', game = null, board = null, code = null, ref = null, solo = null;
let aim = null, tool = 'shot', lineV = false, sel = null, vertical = false, lastEvent = null, lastRule = null, lastTurn = null, over = false, boardUnsub = null;
let vsShown = null;
let lang = store.get('lang') || 0, muted = !!store.get('muted');
const blank = () => ({ name: '', avatar: { color: 0, hat: 1, face: 0 }, stats: { games: 0, wins: 0, shots: 0, hits: 0, sunk: 0 } });
let profile = Object.assign(blank(), store.get('profile'));
let setup = Object.assign({ mode: 'classic', bots: 1, teams: false }, store.get('setup'));

const T = (k, ...a) => (window.I18N[k] ? window.I18N[k][lang] : k).replace(/\{(\d)\}/g, (_, i) => a[i]);
const now = () => Date.now() + offset;
const me = () => solo ? solo.me || 'me' : user && user.uid;
const clone = o => JSON.parse(JSON.stringify(o));
const myName = () => profile.name || (user && user.displayName) || T('you');
const pieceName = k => { const p = E.PIECES[k]; return T(p.t === 'ship' ? 's' + p.n : p.t); };

/* ---------- ovoz ---------- */
let ac;
function ctx() { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; }
function tone(f, to, dur, type = 'sine', at = 0, vol = .2) {
  const a = ctx(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur);
}
function noise(dur, freq, vol = .5) {
  const a = ctx(), n = a.sampleRate * dur, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.buffer = buf; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
}
const SOUND = {
  miss: () => { noise(.35, 1800, .3); tone(500, 120, .25); },
  hit: () => { noise(.6, 700, .9); tone(160, 40, .5, 'square'); },
  sunk: () => { noise(1, 450, 1); tone(300, 40, 1.1, 'sawtooth'); },
  radar: () => [0, .3, .6].forEach(t => tone(1200, 900, .2, 'sine', t)),
  rocket: () => tone(150, 900, .6, 'sawtooth', 0, .12),
  rule: () => [0, .25, .5].forEach(t => tone(700, 1100, .2, 'square', t, .12)),
  turn: () => { tone(660, 660, .12); tone(880, 880, .15, 'sine', .13); },
  tick: () => tone(1000, 900, .05, 'square', 0, .08),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .25, 'triangle', i * .18)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f, .35, 'triangle', i * .25))
};
const play = k => { if (!muted) try { SOUND[k](); } catch {} };

/* ---------- yordamchilar ---------- */
let toastT;
function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const k in attrs || {}) {
    if (k.startsWith('on')) n[k] = attrs[k];
    else if (k === 'html') n.innerHTML = attrs[k];            // faqat o'zimizning SVG chizmalar uchun
    else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
  }
  n.append(...kids.flat(9).filter(x => x != null && x !== false));
  return n;
}
const btn = (text, onclick, cls, disabled) => el('button', { onclick, class: cls, disabled }, text);
const ava = a => el('span', { html: ART.avatar(a) });
const show = (...nodes) => app.replaceChildren(...nodes.flat(9).filter(Boolean));
let modalT;
function modal(content, cls, auto) {
  clearTimeout(modalT);
  const close = () => modalBox.hidden = true;
  modalBox.replaceChildren(el('div', { class: 'card ' + (cls || '') }, content, btn(T('ok'), close, 'primary')));
  modalBox.hidden = false; modalBox.onclick = e => e.target === modalBox && close();
  if (auto) modalT = setTimeout(close, auto);
}
const showRules = () => modal([el('h2', {}, T('rules')), [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => el('p', {}, T('r' + i)))]);

function drawHeader() {
  const inGame = game && game.status !== 'over';
  header.replaceChildren(
    el('h1', { onclick: () => { if (!inGame) home(); } }, T('title')),
    el('button', { class: 'icon', 'aria-label': 'Language', onclick: () => { lang = (lang + 1) % 3; store.set('lang', lang); redraw(); } }, ['UZ', 'RU', 'EN'][lang]),
    el('button', { class: 'icon', 'aria-label': T('rules'), onclick: showRules }, '?'),
    el('button', { class: 'icon', 'aria-label': 'Sound', onclick: () => { muted = !muted; store.set('muted', muted); drawHeader(); } }, muted ? '🔇' : '🔊'),
    el('button', { class: 'icon', 'aria-label': T('profile'), disabled: inGame, onclick: profilePage, html: ART.avatar(profile.avatar) }));
}
function redraw() {
  document.documentElement.lang = ['uz', 'ru', 'en'][lang]; document.title = T('title');
  drawHeader();
  if (game) render(); else ({ home, bots: botsPage, pass: passPage, friends: friendsPage, profile: profilePage }[page] || home)();
}
function reset(name) {
  document.getElementById('cover')?.remove();
  if (ref && name !== 'room' && game && game.status === 'over') {    // tugagan xonadan chiqish
    ref.off(); ref.child(`players/${user.uid}/left`).set(true); ref = null; store.set('room', null);
  }
  if (boardUnsub) { boardUnsub(); boardUnsub = null; }
  page = name; game = null; solo = null; code = null; board = null;
  app.classList.remove('wide'); drawHeader();
}

/* ---------- menyu ---------- */
function home() {
  reset('home');
  show(el('div', { class: 'stack' },
    el('button', { class: 'big', onclick: botsPage }, el('b', {}, '🤖'), T('bots')),
    el('button', { class: 'big', onclick: friendsPage }, el('b', {}, '⚓'), T('friends')),
    btn('📱 ' + T('pass2'), passPage), btn('🏆 ' + T('leaders'), leadersModal)));
}
function modePicker(refresh) {
  return el('div', { class: 'row' }, ['classic', 'random'].map(m => el('button', { class: 'tile' + (setup.mode === m ? ' on' : ''),
    onclick: () => { setup.mode = m; store.set('setup', setup); refresh(); } }, (m === 'classic' ? '⚓ ' : '🎲 ') + T(m), el('small', {}, T(m + 'D')))));
}
function toggles(o, set) {
  return el('div', { class: 'row' }, [5, 8, 10, 12].map(n => btn(n === 5 ? '⚡ 5×5' : `${n}×${n}`, () => set('size', n), (o.size || 10) === n ? 'on' : '')), [['noMine', '💣', 'mine'], ['noPlane', '✈️', 'plane']].map(([k, i, t]) => btn(`${i} ${T(t)} ${o[k] ? '✗' : '✓'}`, () => set(k, !o[k]), o[k] ? '' : 'on')));
}
function passPage() {
  reset('pass');
  const set = (k, v) => { setup[k] = v; store.set('setup', setup); passPage(); };
  show(el('h2', {}, '📱 ' + T('pass2')), el('div', { class: 'card' }, modePicker(passPage), toggles(setup, set), btn(T('play'), () => startSolo(true), 'primary')), btn(T('back'), home));
}
/* qurilmani uzatish: ekran yopiladi */
function handover(u) {
  if (solo.cover) return;
  solo.cover = true; solo.boards[me()] = board;
  const cover = el('div', { id: 'cover', style: 'position:fixed;inset:0;z-index:10;background:var(--paper);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px' },
    el('h2', {}, `📱 ${T('give')}: ${game.players[u].name}`), btn(T('ready'), () => {
      solo.me = u; solo.cover = false; board = solo.boards[u] || null; sel = null; tool = 'shot'; aim = null;
      if (game.status === 'playing') game.deadline = now() + E.turnTime(game, TURN) * 1000;
      cover.remove(); render();
    }, 'primary'));
  document.body.append(cover);
}
function botsPage() {
  reset('bots');
  const set = (k, v) => { setup[k] = v; store.set('setup', setup); botsPage(); };
  show(el('h2', {}, '🤖 ' + T('bots')), el('div', { class: 'card' }, modePicker(botsPage),
    el('h3', {}, T('opp')), el('div', { class: 'row' }, [1, 2, 3].map(n => btn(String(n), () => set('bots', n), setup.bots === n ? 'on' : ''))),
    setup.bots === 3 && el('div', { class: 'row' }, btn(T('ffa'), () => set('teams', false), setup.teams ? '' : 'on'), btn(T('teams'), () => set('teams', true), setup.teams ? 'on' : '')),
    toggles(setup, set), el('div', { class: 'row' }, btn(T('play'), () => startSolo(), 'primary'))), btn(T('back'), home));
}
function friendsPage() {
  reset('friends');
  if (!online) return show(el('h2', {}, '⚓ ' + T('friends')), el('div', { class: 'card' }, T('soon')), btn(T('back'), home));
  if (!user) return show(el('h2', {}, '⚓ ' + T('friends')), loginCard(), btn(T('back'), home));
  const input = el('input', { id: 'code', inputmode: 'numeric', maxlength: 4, placeholder: T('code'), size: 10 });
  show(el('h2', {}, '⚓ ' + T('friends')),
    el('div', { class: 'card stack' }, modePicker(friendsPage), btn(T('create'), createRoom, 'primary')),
    el('div', { class: 'card stack' }, input, btn(T('join'), () => joinRoom(input.value.trim()))),
    btn(T('back'), home));
}
function loginCard() {
  const nick = el('input', { id: 'nick', placeholder: T('nick'), autocomplete: 'username', maxlength: 16 });
  const pass = el('input', { id: 'pass', type: 'password', placeholder: T('pass'), autocomplete: 'current-password' });
  const go = async isNew => {
    const n = nick.value.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) return toast(T('badNick'));
    const mail = n.toLowerCase() + '@dengizjangi.example';
    try {
      if (isNew) {
        const c = await auth.createUserWithEmailAndPassword(mail, pass.value);
        await c.user.updateProfile({ displayName: n });
        user = auth.currentUser; profile = { ...blank(), name: n, avatar: profile.avatar }; saveProfile(); friendsPage();
      } else await auth.signInWithEmailAndPassword(mail, pass.value);
    } catch (e) { toast(T(e.code === 'auth/email-already-in-use' ? 'taken' : e.code === 'auth/network-request-failed' ? 'netErr' : 'badLogin')); }
  };
  return el('div', { class: 'card stack' }, nick, pass, btn(T('login'), () => go(false), 'primary'), btn(T('signup'), () => go(true)));
}

/* ---------- unvon va bezaklar ---------- */
const RANKS = [0, 500, 1200, 2500, 4000];
const BADGES = ['⚓', '🧭', '⭐', '🎖️', '💎', '👑'];
const look = () => { const s = profile.stats; return { ...profile.avatar, pts: myPts(), ws: s.ws || 0, form5: s.form || '', games: s.games, wins: s.wins, sunk: s.sunk, best: s.best || 0 }; };
const title = a => `${BADGES[rankOf(a.pts || 0)]} ${T('rank' + rankOf(a.pts || 0))}`;
const fireTag = a => a.ws >= 3 ? ` 🔥${a.ws}` : '';
const statRows = a => el('p', {}, title(a), el('br'), `${T('games')}: ${a.games || 0}, ${T('wins')}: ${a.wins || 0}, ${T('sunkN')}: ${a.sunk || 0}`, el('br'),
  `${T('best')}: ${a.best || '—'}`, el('br'), a.form5 || '', fireTag(a), (a.sunk || 0) >= 100 ? [el('br'), '🌊 ' + T('genius')] : null);
const playerModal = p => modal([ava(p.avatar), el('h2', {}, p.name), statRows(p.avatar)]);
function versus(key) {
  modal([el('h2', {}, 'VS'), el('div', { class: 'row' }, game.order.map(u => el('div', { class: 'tile' }, ava(game.players[u].avatar), el('h3', {}, game.players[u].name), statRows(game.players[u].avatar)))), game.first && el('h3', {}, `🪙 ${T('side' + game.toss)} → ${game.players[game.first].name}`), key && ruleCard(key, true)], 'alert', 4000);
}
function fillReveal() {
  const box = document.getElementById('reveal');
  if (!box) return;
  box.replaceChildren(...game.order.filter(u => u !== me() && game.players[u]).map(u => {
    const items = solo ? solo.boards[u].items : (game.reveal || {})[u];
    return items && el('div', { class: 'panel side' }, el('h3', {}, game.players[u].name), grid({ items: Object.values(items), marks: (game.marks || {})[u], look: game.players[u].avatar }));
  }).filter(Boolean));
}
const LOOKS = { skin: [0, 100, 300, 700, 1500], form: [0, 400, 1200], deco: [0, 200, 600, 2500], top: [0, 150, 400, 900, 2000], frame: [0, 500, 1200, 2500, 4000], beast: [0, 0, 500, 1200, 2500, 4000, 1500, 2500, 4000] };
const myPts = () => profile.stats.pts || 0;
const rankOf = pts => RANKS.filter(n => pts >= n).length - 1;
function rankCard() {
  return el('div', { class: 'card' }, el('h3', {}, `${title(look())}, ${myPts()} ${T('pts')}`),
    el('table', {}, RANKS.map((n, i) => el('tr', { class: i === rankOf(myPts()) ? 'me' : '' },
      el('td', {}, (myPts() >= n ? '' : '🔒 ') + BADGES[i] + ' ' + T('rank' + i)), el('td', {}, `${n} ${T('pts')}`)))),
    el('p', { class: 'muted' }, T('ptsHint')));
}
function looksCard() {
  return el('div', { class: 'card looks' }, Object.entries(LOOKS).map(([k, costs]) => [el('h3', {}, T(k)), el('div', { class: 'fleet' }, costs.map((cost, v) =>
    el('button', { 'data-s': '★'.repeat(v + 1), class: (profile.avatar[k] || 0) === v ? 'on' : '', disabled: myPts() < cost, onclick: () => { profile.avatar[k] = v; saveProfile(); profilePage(); } },
      el('span', { html: k === 'frame' || k === 'beast' ? ART.avatar({ ...profile.avatar, [k]: v }) : ART.ship(3, false, { ...profile.avatar, [k]: v }) }), myPts() < cost ? `🔒 ${cost}` : '✓')))]));
}

/* maxsus ramkalar: [nom, ochilish sharti] */
const SPECIAL = [['sp0', s => s.ny], ['sp1', s => s.sunk >= 50], ['sp2', s => s.cups], ['sp3', s => s.spring], ['sp4', s => s.bestWs >= 10], ['sp5', s => s.wins >= 50]];
function specialCard() {
  return el('div', { class: 'card looks' }, el('h3', {}, '⭐ ' + T('special')), el('div', { class: 'fleet' }, SPECIAL.map(([key, has], i) => {
    const v = 5 + i, open = !!has(profile.stats);
    return el('button', { class: profile.avatar.frame === v ? 'on' : '', disabled: !open, onclick: () => { profile.avatar.frame = v; saveProfile(); profilePage(); } },
      el('span', { html: ART.avatar({ ...profile.avatar, frame: v }) }), el('br'), T(key), el('br'), open ? '✓' : '🔒 ' + T(key + 'D'));
  })));
}

/* ---------- profil ---------- */
function saveProfile() {
  store.set('profile', profile);
  if (user) db.ref('users/' + user.uid).set(profile).catch(() => toast(T('netErr')));
}
function profilePage() {
  reset('profile');
  const a = profile.avatar, s = profile.stats;
  const pick = (k, v) => { a[k] = v; saveProfile(); profilePage(); };
  const name = el('input', { id: 'pname', maxlength: 16, value: profile.name, placeholder: T('name') });
  const opts = (k, n) => el('div', { class: 'row' }, [...Array(n).keys()].map(v =>
    el('button', { class: 'opt' + (a[k] === v ? ' on' : ''), onclick: () => pick(k, v), html: ART.avatar({ ...a, [k]: v }) })));
  show(el('h2', {}, T('profile')),
    el('div', { class: 'card' }, el('div', { class: 'bigava', html: ART.avatar(a) }),
      el('div', { class: 'row' }, name, btn(T('save'), () => { profile.name = name.value.trim(); saveProfile(); toast(T('saved')); }, 'primary')),
      el('h3', {}, T('color')), el('div', { class: 'row' }, ['#4a90d9', '#e2574c', '#3fae74', '#e9a23b', '#8e6bd0', '#2bb3b1'].map((c, i) =>
        el('button', { class: 'swatch', style: `background:${c};border-width:${a.color === i ? 4 : 1}px`, 'aria-label': T('color') + ' ' + (i + 1), onclick: () => pick('color', i) })))),
    el('div', { class: 'card stats' }, [[T('games'), s.games], [T('wins'), s.wins], [T('acc'), (s.shots ? Math.round(100 * s.hits / s.shots) : 0) + '%'], [T('sunkN'), s.sunk]]
      .map(([t, v]) => el('div', {}, t, el('b', {}, String(v))))),
    profile.stats.sunk >= 100 && el('div', { class: 'ruletag' }, '🌊 ' + T('genius')),
    el('p', {}, `${T('best')}: ${s.best || '—'}`, el('br'), s.form || '', fireTag(look())),
    rankCard(), looksCard(), specialCard(),
    el('div', { class: 'row' }, user && btn(T('logout'), async () => { await auth.signOut(); profile = blank(); store.set('profile', null); home(); }), btn(T('back'), home)));
}

/* ---------- reyting (jonli) ---------- */
function periods() {
  const d = new Date(now() + 5 * 3600e3);
  const monday = new Date(d); monday.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return { day: d.toISOString().slice(0, 10), week: monday.toISOString().slice(0, 10), all: 'all' };
}
function liveBoard() {
  const box = el('div', { class: 'card' });
  if (!online || !user) { box.append(T(online ? 'login' : 'soon')); return box; }
  let off = null, seen = false;
  const open = period => {
    if (off) off();
    const q = db.ref(`scores/${period}/${periods()[period]}`).orderByChild('pts').limitToLast(10);
    const body = el('div');
    box.replaceChildren(el('h3', {}, '🏆 ' + T('leaders')),
      el('div', { class: 'row' }, ['day', 'week', 'all'].map(k => btn(T(k), () => open(k), k === period ? 'on' : ''))), body);
    let first = true;
    const cb = q.on('value', snap => {
      const rows = []; snap.forEach(c => { rows.unshift({ uid: c.key, ...c.val() }); });
      body.replaceChildren(rows.length ? el('table', {}, rows.map((r, i) => el('tr', { class: (r.uid === user.uid ? 'me ' : '') + (first ? 'in' : ''), style: `animation-delay:${i * .08}s` },
        el('td', {}, ['🥇', '🥈', '🥉'][i] || String(i + 1)), el('td', {}, ava(r.avatar), ' ' + r.name), el('td', {}, `${r.pts} ${T('pts')}`)))) : el('p', {}, T('empty')));
      first = false;
    });
    off = () => q.off('value', cb);
  };
  open('day');
  boardUnsub = () => off && off();
  return box;
}
function leadersModal() { if (boardUnsub) boardUnsub(); modal(liveBoard()); }

async function saveResult() {
  if (solo?.pass) return;
  const uid = me(), p = game.players[uid], win = game.winners.includes(uid) ? 1 : 0, gid = game.id;
  if (store.get('counted') !== gid) {
    store.set('counted', gid);
    const s = profile.stats;
    s.games++; s.wins += win; s.shots += p.shots || 0; s.hits += p.hits || 0; s.sunk += p.sunk || 0;
    if (!solo) { s.ws = win ? (s.ws || 0) + 1 : 0; s.form = [...(s.form || ''), win ? '✅' : '❌'].slice(-5).join(''); }
    const d = new Date(now()), mo = d.getMonth() + 1;
    if ((mo === 12 && d.getDate() >= 20) || (mo === 1 && d.getDate() <= 15)) s.ny = 1;
    if (mo === 3 || mo === 4) s.spring = 1;
    s.bestWs = Math.max(s.bestWs || 0, s.ws || 0);
    if (win && p.shots) s.best = Math.min(s.best || 999, p.shots);
    saveProfile();
  }
  if (solo) return;                                           // kompyuter bilan o'yinga reyting ochkosi yo'q
  const pts = E.points(game, uid);
  const pot = Object.values(game.players).reduce((a, q) => a + (q.bet || 0), 0);
  await addPts(gid, pts + (win ? Math.floor(pot / game.winners.length) : 0) - (p.bet || 0), win);
}
async function addPts(gid, pts, win) {
  const uid = me();
  const claim = await db.ref(`claimed/${uid}/${gid}`).transaction(v => v ? undefined : true);
  if (!claim.committed) return;
  profile.stats.pts = myPts() + pts; saveProfile();
  for (const [per, key] of Object.entries(periods()))
    await db.ref(`scores/${per}/${key}/${uid}`).transaction(v => ({ name: myName(), avatar: profile.avatar, pts: ((v && v.pts) || 0) + pts, wins: ((v && v.wins) || 0) + win }));
}

/* ---------- xona ---------- */
const newPlayer = (name, avatar) => ({ name, avatar, alive: true, ready: false, sunk: 0, shots: 0, hits: 0, idle: 0, inv: E.inventory() });
async function createRoom() {
  for (let n = 0; n < 30; n++) {
    const c = String(1000 + Math.floor(Math.random() * 9000)), at = now();
    const r = await db.ref('rooms/' + c).transaction(v => {
      if (v && at - v.created < 3 * 3600e3) return;
      return { created: at, host: user.uid, status: 'lobby', mode: setup.mode, teams: false, seed: at % 1e9, order: [user.uid], players: { [user.uid]: newPlayer(myName(), look()) } };
    });
    if (r.committed) return enter(c);
  }
  toast(T('netErr'));
}
async function joinRoom(c) {
  if (!/^\d{4}$/.test(c)) return toast(T('badCode'));
  const found = await db.ref('rooms/' + c).once('value');
  if (!found.exists()) return toast(T('noRoom'));
  const r = await db.ref('rooms/' + c).transaction(v => {
    if (!v) return v;
    if (v.players[user.uid]) return v;
    if (v.status !== 'lobby' || v.order.length >= (v.fmt ? 8 : 4)) return;
    v.players[user.uid] = newPlayer(myName(), look()); v.order.push(user.uid);
    return v;
  });
  if (!r.committed || !r.snapshot.exists()) return toast(T('full'));
  enter(c);
}
function clearRun() { over = false; lastEvent = null; lastRule = null; lastTurn = null; sel = null; tool = 'shot'; aim = null; modalBox.hidden = true; }
async function enter(c) {
  reset('room'); clearRun();
  code = c; store.set('room', c);
  const val = (await db.ref(`boards/${c}/${user.uid}`).once('value')).val();
  ref = db.ref('rooms/' + c);
  ref.on('value', s => {
    const v = s.val();
    if (!v || !v.players || !v.players[user.uid]) return leaveLocal();
    if (game && game.created !== v.created) {             // revansh boshlandi
      if (boardUnsub) { boardUnsub(); boardUnsub = null; }
      board = null; clearRun();
    }
    if (val && val.created === v.created && !board) board = val.board;
    game = v; game.id = c + '-' + v.created;
    onChange();
  });
}
function saveBoard() { if (!solo) db.ref(`boards/${code}/${user.uid}`).set({ created: game.created, board }); }
function leaveLocal() { if (ref) ref.off(); ref = null; store.set('room', null); game = null; home(); }
async function leave() {
  if (solo) return home();
  const uid = user.uid;
  await ref.transaction(v => {
    if (!v) return v;
    if (v.status === 'lobby') {
      delete v.players[uid]; v.order = v.order.filter(u => u !== uid);
      if (!v.order.length) return null;
      v.host = v.order[0];
    } else if (v.status !== 'over' && v.status !== 'tour') removePlayer(v, uid);
    return v;
  });
  leaveLocal();
}
function removePlayer(v, uid) {
  if (v.pending && (v.pending.to === uid || v.pending.from === uid)) v.pending = null;
  E.eliminate(v, uid, now(), TURN);
  if (v.status === 'placing') maybeBegin(v);
}
function maybeBegin(v) {
  if (v.status === 'placing' && v.order.filter(u => v.players[u].alive).every(u => v.players[u].ready)) {
    if (v.order.length === 2) {                                   // tanga: kim boshlaydi
      const pick = v.pick || { u: v.order[0], s: 0 }, toss = Math.random() < .5 ? 0 : 1;
      v.toss = toss; v.first = toss === pick.s ? pick.u : v.order.find(u => u !== pick.u);
    }
    E.start(v, now(), TURN); v.deadline += 4000;
  }
}
function change(fn) {
  if (solo) { fn(game); onChange(); return Promise.resolve(); }
  return ref.transaction(v => { if (!v) return v; fn(v); return v; });
}

function rematch() {
  if (solo) return startSolo(solo.pass);
  change(v => {
    if (v.status !== 'over') return;
    v.order = v.order.filter(u => v.players[u] && !v.players[u].left);
    for (const u in v.players) if (!v.order.includes(u)) delete v.players[u];
    for (const u of v.order) v.players[u] = newPlayer(v.players[u].name, v.players[u].avatar);
    if (!v.order.includes(v.host)) v.host = v.order[0];
    v.teams = !!v.teams && v.order.length === 4;
    v.created = now(); v.seed = v.created % 1e9;
    v.status = v.order.length > 1 ? 'placing' : 'lobby'; v.deadline = v.created + PLACE * 1000;
    v.pick = v.first = v.reveal = v.marks = v.wrecks = v.event = v.out = v.winners = v.pending = v.rule = null;
  });
}

/* ---------- turnir ---------- */
function finishCheck(v) {
  v.order = v.order.filter(u => v.ok[u]);
  for (const u in v.players) if (!v.ok[u]) delete v.players[u];
  if (!v.order.includes(v.host)) v.host = v.order[0];
  if (v.order.length >= (v.fmt === 'cup' ? 4 : 3)) TOUR.start(v); else v.status = 'lobby';
  v.ok = null;
}
function checkDone() {
  if (game && game.status === 'check' && now() - game.checkAt >= 10000) change(v => { if (v.status === 'check') finishCheck(v); });
}
function toHub() {
  const hub = game.hub;
  ref.off(); ref = null; enter(hub);
}
function report() {
  const [, r, i] = game.id.split('-').map(Number), w = game.winners[0], hub = game.hub;
  E.setSize(game.size);
  const left = E.used(game).filter(k => E.PIECES[k].t !== 'mine').length - Object.values((game.wrecks || {})[w] || {}).filter(Boolean).length;
  return db.ref('rooms/' + hub).transaction(v => { if (v && v.tour) TOUR.report(v, r, i, w, left); return v; });
}
async function playMatch(r, i) {
  const hub = game, m = hub.tour.rounds[r][i], key = `${code}-${r}-${i}`, at = now(), hubCode = code;
  await db.ref('rooms/' + key).transaction(v => {
    if (v && v.parent === hub.created) return v;
    const pl = u => newPlayer(hub.players[u].name, hub.players[u].avatar);
    return { created: at, parent: hub.created, hub: hubCode, size: hub.size || 10, host: m.a, status: 'placing', mode: hub.mode, noMine: !!hub.noMine, noPlane: !!hub.noPlane, seed: at % 1e9, order: [m.a, m.b], players: { [m.a]: pl(m.a), [m.b]: pl(m.b) }, deadline: at + PLACE * 1000 };
  });
  ref.off(); ref = null; enter(key);
}
async function tourPrize() {
  const place = TOUR.standings(game).findIndex(s => s.u === me());
  if (place === 0 && !profile.stats.cups) { profile.stats.cups = 1; saveProfile(); }
  if (place >= 0) await addPts('T' + game.id, TOUR.PRIZES[place] || 20, place ? 0 : 1);
}
function tourScreen() {
  const t = game.tour, cur = TOUR.current(t), nm = u => game.players[u] ? game.players[u].name : '—';
  const stage = (r, i) => game.fmt !== 'cup' ? `${T('round')} ${r + 1}` : t.rounds[r].length === 4 ? T('quarter') : t.rounds[r][0].bronzeRound ? T(i ? 'bronze' : 'final') : T('semi');
  const mineAt = cur < 0 ? -1 : t.rounds[cur].findIndex(m => !m.w && (m.a === me() || m.b === me()));
  show(el('h2', {}, '🏆 ' + T(game.fmt)),
    mineAt >= 0 ? btn(`⚔ ${stage(cur, mineAt)}: ${T('play')}`, () => playMatch(cur, mineAt), 'primary') : cur >= 0 && el('p', {}, T('waitMatch')),
    el('div', { class: 'card' }, el('h3', {}, T(cur < 0 ? 'results' : 'table')), el('table', {}, TOUR.standings(game).map((s, i) => el('tr', { class: s.u === me() ? 'me' : '' },
      el('td', {}, ['🥇', '🥈', '🥉'][cur < 0 ? i : -1] || String(i + 1)), el('td', {}, nm(s.u), el('br'), el('small', {}, title(game.players[s.u].avatar))),
      el('td', {}, cur < 0 ? `+${TOUR.PRIZES[i] || 20}` : `${s.pts} (${s.diff > 0 ? '+' : ''}${s.diff})`))))),
    el('div', { class: 'card' }, t.rounds.map((round, r) => round.map((m, i) => el('p', {}, `${stage(r, i)}: ${m.w === m.a ? '✅ ' : ''}${nm(m.a)} – ${m.w && m.w === m.b ? '✅ ' : ''}${nm(m.b)}`)))),
    btn(T('leave'), leave));
}

/* ---------- kompyuter ---------- */
function startSolo(pass) {
  reset('room'); clearRun();
  solo = { boards: {}, wait: 0, pass: !!pass };
  const n = pass ? 1 : setup.bots;
  E.setSize(setup.size);
  game = { id: 'solo' + Date.now(), status: 'placing', size: setup.size || 10, mode: setup.mode, noMine: !!setup.noMine, noPlane: !!setup.noPlane, teams: n === 3 && setup.teams, seed: Date.now() % 1e9,
    order: ['me'], players: { me: newPlayer(myName(), look()) }, deadline: now() + PLACE * 1000 };
  if (pass) { game.order.push('p2'); game.players.p2 = newPlayer(T('p2'), { color: 1 }); }
  for (let i = 1; !pass && i <= n; i++) {
    const u = 'bot' + i;
    game.order.push(u); game.players[u] = { ...newPlayer('Robot ' + i, { color: i, hat: (i + 1) % 4, face: i }), ready: true };
    solo.boards[u] = E.randomBoard(undefined, E.used(game));
  }
  onChange();
}
const pickOne = a => a[Math.floor(Math.random() * a.length)];
function botMove() {
  const bot = game.turn, to = E.target(game, bot);
  const marks = (game.marks || {})[to] || {}, free = [...Array(E.N * E.N).keys()].filter(i => !E.fired(marks[i]));
  const found = free.filter(i => marks[i] === 'found');
  const near = free.filter(i => [i - E.N, i + E.N, i % E.N ? i - 1 : -1, i % E.N < E.N - 1 ? i + 1 : -1].some(j => marks[j] === 'hit'));
  const cell = pickOne(found.length ? found : near.length ? near : free);
  const weapons = E.ROCKETS.filter(t => E.allowed(game, bot, t));
  const type = weapons.length && (!E.allowed(game, bot, 'shot') || Math.random() < .08) ? pickOne(weapons) : 'shot';
  fire({ from: bot, to, type, cell, v: Math.random() < .5, id: now() + Math.random() });
}

/* ---------- zarba ---------- */
function fire(shot) {
  if (shot.type === 'shot' && Math.random() < (E.rule(game).drift || 0)) {
    const marks = (game.marks || {})[shot.to] || {};
    const near = E.around(shot.cell).filter(i => i !== shot.cell && !E.fired(marks[i]));
    if (near.length) { shot.cell = pickOne(near); shot.drift = true; }
  }
  if (shot.type !== 'shot') play(shot.type === 'radar' ? 'radar' : 'rocket');
  if (solo) {
    const b = shot.to === me() ? board : solo.boards[shot.to];
    const res = E.resolve(b, shot, (game.marks || {})[shot.to] || {});
    solo.wait = now() + 1100;
    return change(g => { E.spend(g, shot); E.apply(g, shot, res, now(), TURN); });
  }
  return change(v => {
    if (v.status !== 'playing' || v.turn !== shot.from || v.pending) return;
    E.spend(v, shot); v.pending = { ...shot, at: now() };
  });
}
const myTurn = () => game.status === 'playing' && game.turn === me() && !game.pending && !(solo && now() < solo.wait);
function onTarget(i) {
  if (!myTurn()) return;
  const to = E.target(game, me());
  if (!E.allowed(game, me(), tool)) return toast(T('blocked'));
  if (tool === 'shot' && E.fired(((game.marks || {})[to] || {})[i])) return toast(T('already'));
  if (tool !== 'shot' && aim !== i) { aim = i; play('tick'); return render(); }      // avval ko'rsatamiz
  const type = tool; tool = 'shot'; aim = null;
  fire({ from: me(), to, type, cell: i, v: lineV, id: now() });
}
function onMine(i) {
  if (tool !== 'shield' || !myTurn()) return;
  const s = board.items.find(x => x.cells.includes(i) && x.t !== 'mine' && !x.cells.every(j => (board.hits || {})[j]));
  if (!s || !E.allowed(game, me(), 'shield')) return;
  board.shield = s.k; tool = 'shot'; saveBoard(); play('radar'); toast(T('shieldOn'));
  const uid = me(); change(v => { v.players[uid].inv.shield--; });
}
let resolving = null;
async function answer() {                        // o'zimga otilgan zarbani faqat mening qurilmam hisoblaydi
  const p = game.pending;
  if (solo || !p || p.to !== user.uid || !board || resolving === p.id) return;
  resolving = p.id;
  const copy = clone(board), res = E.resolve(copy, p, (game.marks || {})[user.uid] || {});
  const r = await ref.transaction(v => {
    if (!v) return v;
    if (!v.pending || v.pending.id !== p.id) return;
    E.apply(v, p, res, now(), TURN); return v;
  });
  if (r.committed) { board = copy; saveBoard(); render(); }
}
/* Josuslik: har bir flotdan bitta katak oshkor bo'ladi */
function spy() {
  const r = game.rule;
  const count = E.rule(game).spy;
  if (game.status !== 'playing' || !count) return;
  const owners = solo ? game.order : [user.uid];
  for (const u of owners) {
    const b = !solo || (!solo.pass && u === 'me') ? board : solo.boards[u];
    if (!b || b.spy === r.id || !game.players[u].alive) continue;
    b.spy = r.id;
    const marks = (game.marks || {})[u] || {};
    const cells = b.items.filter(s => s.t !== 'mine').flatMap(s => s.cells).filter(i => !marks[i]);
    if (!cells.length) continue;
    const found = {};
    for (let n = 0; n < count && cells.length; n++) found[cells.splice(Math.floor(Math.random() * cells.length), 1)[0]] = 'found';
    saveBoard();
    change(v => { v.marks = v.marks || {}; v.marks[u] = Object.assign({}, v.marks[u], found); });
  }
}

function announce() {
  const e = game.event;
  if (!e || e.id === lastEvent) return;
  lastEvent = e.id;
  const who = game.players[e.from].name, where = E.name(e.cell), mine = e.from === me();
  if (e.type === 'radar') { toast(mine ? T('foundMsg', e.found) : `${who} ${T('scanned')}`); return; }
  const sunk = e.sunk ? e.sunk.split(',').map(Number) : [];
  const [sound, text] = sunk.length ? ['sunk', T('sunkMsg', sunk.map(pieceName).join(', '))] : e.boom ? ['hit', T('boomMsg')]
    : e.hit ? ['hit', T(mine && e.type === 'shot' && !E.rule(game).shots && E.rule(game).again !== false ? 'hit' : 'hitO')] : e.shielded ? ['radar', T('shieldMsg')] : ['miss', T('miss')];
  play(sound); toast(`${who} → ${where}: ${text}${e.drift ? ' · ' + T('drift') : ''}`);
  if (e.bonus) setTimeout(() => toast(`🎁 ${who}: ${T('bonus', T(e.bonus))}`), 2700);
  if (e.boom) setTimeout(() => mineBack(e), 0);
  if ((sunk.length || e.boom) && navigator.vibrate) try { navigator.vibrate(200); } catch {}
  if (e.to === me() && (e.hit || e.boom)) { app.classList.add('shake'); setTimeout(() => app.classList.remove('shake'), 450); if (navigator.vibrate) try { navigator.vibrate(200); } catch {} }
}
/* minani bosgan o'yinchining xuddi shu katagi ochiladi */
function mineBack(e) {
  const b = e.from === me() ? board : solo && solo.boards[e.from];
  if (!b) return;
  const found = {};
  for (const i of (e.cells || '').split(',')) {
    if ((game.marks?.[e.to] || {})[i] !== 'boom' || (game.marks?.[e.from] || {})[i]) continue;
    found[i] = b.items.some(s => s.t !== 'mine' && s.cells.includes(+i)) ? 'found' : 'miss';
  }
  if (Object.keys(found).length) change(v => { v.marks = v.marks || {}; v.marks[e.from] = Object.assign({}, v.marks[e.from], found); });
}
function announceRule() {
  const key = E.ruleKey(game);
  if (game.status !== 'playing') return;
  if (!game.turnNo && !game.event && vsShown !== game.id) { vsShown = game.id; if (key) lastRule = game.rule.id; return versus(key); }
  if (!key || game.rule.id === lastRule) return;
  lastRule = game.rule.id; tool = 'shot'; play('rule');
  modal(ruleCard(key, true), 'alert', 6000);
}
const ruleInfo = key => ({ icon: RULES.RULEBOOK[key].icon, name: RULES.RULEBOOK[key].name[lang], text: RULES.describe(key, lang) });
function ruleCard(key, isNew) {
  const r = ruleInfo(key);
  return [isNew && el('h2', {}, '⚠ ' + T('cond')), el('b', {}, r.icon), el('h2', {}, r.name), el('p', {}, r.text)];
}

function onChange() {
  E.setSize(game.size);
  announce(); announceRule();
  if (game.status === 'playing' && game.turn === me() && lastTurn !== me()) play('turn');
  lastTurn = game.turn;
  if (game.status === 'over' && !over) {
    over = true; modalBox.hidden = true;
    const win = game.winners.includes(me());
    play(win ? 'win' : 'lose'); if (win) confetti();
    saveResult().catch(() => toast(T('netErr')));
    if (!solo && board) ref.child('reveal/' + me()).set(board.items);
    if (game.hub) report().catch(() => toast(T('netErr')));
    drawHeader(); render(); fillReveal(); return;
  }
  if (game.status === 'tour' && TOUR.current(game.tour) === -1) tourPrize().catch(() => toast(T('netErr')));
  if (over) return fillReveal();                              // yakuniy oyna bir marta chiziladi, reyting jonli yangilanadi
  drawHeader(); render(); answer(); spy();
}
function confetti() {
  for (let i = 0; i < 70; i++) {
    const c = el('div', { class: 'confetti', style: `left:${Math.random() * 100}vw;background:${pickOne(['#c9302c', '#1d3f8f', '#ffd23f', '#2e9e5b'])};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random()}s` });
    document.body.append(c); setTimeout(() => c.remove(), 5500);
  }
}

/* ---------- doska ---------- */
function pieceNode(s, cls, look) {
  const cols = s.cells.map(i => i % E.N), rows = s.cells.map(i => Math.floor(i / E.N));
  const c = Math.min(...cols), r = Math.min(...rows), w = Math.max(...cols) - c + 1, h = Math.max(...rows) - r + 1;
  const art = s.t === 'plane' ? ART.plane() : s.t === 'mine' ? ART.mine() : ART.ship(s.cells.length, h > 1, look);
  return el('div', { class: 'piece ' + cls, style: `grid-column:${c + 2}/span ${w};grid-row:${r + 2}/span ${h}`, html: art });
}
function grid({ items, wrecks, marks = {}, onCell, fresh = [], shield, selected, aimed = [], look = profile.avatar }) {
  const g = el('div', { class: 'board' });
  const at = (r, c) => `grid-row:${r + 1};grid-column:${c + 1}`;
  g.append(el('div', { style: at(0, 0) }));
  g.style.gridTemplateColumns = `.75fr repeat(${E.N},1fr)`; g.style.gridTemplateRows = `auto repeat(${E.N},auto)`;
  [...E.LETTERS.slice(0, E.N)].forEach((l, c) => g.append(el('div', { class: 'lab', style: at(0, c + 1) }, l)));
  for (let i = 0; i < E.N * E.N; i++) {
    const r = Math.floor(i / E.N), c = i % E.N;
    if (!c) g.append(el('div', { class: 'lab', style: at(r + 1, 0) }, String(r + 1)));
    g.append(el('button', { class: 'c', style: at(r + 1, c + 1), 'aria-label': E.name(i), 'data-i': i, onclick: onCell && (() => onCell(i)) }));
  }
  for (const s of items || []) g.append(pieceNode(s, (shield === s.k ? 'shielded ' : '') + (selected === s.k ? 'sel' : ''), look));
  for (const [k, cells] of Object.entries(wrecks || {})) if (cells && !items) g.append(pieceNode({ t: E.PIECES[k].t, cells: Object.values(cells) }, 'wreck', look));
  for (const [i, m] of Object.entries(marks)) if (m) g.append(el('div', { class: `fx ${m}${fresh.includes(i) ? ' new' : ''}`, style: at(Math.floor(i / E.N) + 1, i % E.N + 1) }));
  for (const i of aimed) g.append(el('div', { class: 'fx aim', style: at(Math.floor(i / E.N) + 1, i % E.N + 1) }));
  return g;
}

/* ---------- joylash ---------- */
function placing() {
  if (!board) board = E.randomBoard(undefined, E.used(game));
  const left = E.used(game).filter(k => !board.items.some(s => s.k === k));
  if (sel == null && left.length) sel = left[0];
  const put = (k, start, v) => {
    const others = board.items.filter(s => s.k !== k), cells = E.shape(E.PIECES[k], start, v);
    if (!E.fits(others, cells)) { toast(T('noFit')); return false; }
    board.items = others.concat({ t: E.PIECES[k].t, k, cells }); return true;
  };
  const tap = i => {
    const s = board.items.find(x => x.cells.includes(i));
    if (s) { sel = s.k; vertical = s.cells.length > 1 && s.cells[1] - s.cells[0] === 10; }
    else if (sel != null && put(sel, i, vertical) && left.includes(sel)) sel = null;
    render();
  };
  const orient = v => {
    vertical = v;
    const s = board.items.find(x => x.k === sel);
    if (s && s.t === 'ship') put(sel, s.cells[0], v);
    render();
  };
  const mini = k => { const p = E.PIECES[k]; return p.t === 'plane' ? ART.plane() : p.t === 'mine' ? ART.mine() : ART.ship(p.n); };
  show(el('h2', {}, T('place')), !solo && el('p', { class: 'muted' }, `${T('code')}: ${code}`), timerBar(),
    el('div', { class: 'panel', style: 'margin:auto' }, grid({ items: board.items, onCell: tap, selected: sel })),
    el('p', { class: 'muted' }, sel == null ? T('placeHint') : `${pieceName(sel)}. ${T('placeHint')}`),
    el('div', { class: 'row' }, btn(T('horiz'), () => orient(false), vertical ? '' : 'on'), btn(T('vert'), () => orient(true), vertical ? 'on' : '')),
    left.length > 0 && el('div', { class: 'fleet' }, left.map(k => el('button', { class: sel === k ? 'on' : '', onclick: () => { sel = k; render(); } }, el('span', { html: mini(k) }), pieceName(k)))),
    game.order.length === 2 && el('div', { class: 'row' }, '🪙', [0, 1].map(s => btn(T('side' + s), () => change(v => { if (!v.pick || v.pick.u === me()) v.pick = { u: me(), s }; }),
      game.pick && (game.pick.u === me() ? game.pick.s : 1 - game.pick.s) === s ? 'on' : '', !!game.pick && game.pick.u !== me()))),
    el('div', { class: 'row' }, btn(T('auto'), () => { board = E.randomBoard(undefined, E.used(game)); sel = null; render(); }), btn(T('clear'), () => { board.items = []; sel = null; render(); })),
    el('div', { class: 'row' }, btn('⚔ ' + T('ready'), ready, 'primary', left.length > 0), btn(T('leave'), leave)));
}
function ready() {
  board.hits = {}; saveBoard(); sel = null;
  const uid = me();
  if (solo) solo.boards[uid] = board;
  change(v => { if (v.status !== 'placing') return; if (!solo?.pass) v.players[uid].avatar = look(); v.players[uid].ready = true; maybeBegin(v); });
  if (solo?.pass && game.status === 'placing') handover(uid === 'me' ? 'p2' : 'me');
}

/* ---------- ekranlar ---------- */
const timerBar = () => el('div', { class: 'timer', id: 'timer' }, el('i'));
const teamClass = u => !game.teams ? '' : game.order.indexOf(u) % 2 ? ' tB' : ' tA';
function playersRow() {
  return el('div', { class: 'row players' }, game.order.map(u => {
    const p = game.players[u];
    return el('span', { onclick: () => playerModal(p), class: (!p.alive ? 'out' : game.status === 'playing' && game.turn === u ? 'turn' : '') + teamClass(u) },
      ava(p.avatar), BADGES[rankOf(p.avatar.pts || 0)] + ' ' + (u === me() ? `${p.name} (${T('you')})` : p.name) + fireTag(p.avatar) + (p.skip ? ' 💤' : ''));
  }));
}
function lobby() {
  const host = game.host === me(), n = game.order.length;
  const setRoom = (k, v) => change(r => { r[k] = v; });
  const stake = !game.fmt && el('div', { class: 'row' }, T('wager'), [0, 50, 100, 200].map(x => btn(String(x), () => change(v => { v.players[me()].bet = x; }), (game.players[me()]?.bet || 0) === x ? 'on' : '', x > myPts())));
  const opts = toggles(game, (k, v) => { if (host) setRoom(k, v); });
  show(el('h2', {}, T('code')), el('div', { class: 'code' }, code), el('p', { class: 'muted' }, T('share')), playersRow(),
    el('div', { class: 'card' }, el('p', {}, (game.mode === 'random' ? '🎲 ' : '⚓ ') + T(game.mode)), opts,
      host && el('div', { class: 'row' }, ['classic', 'random'].map(m => btn(T(m), () => setRoom('mode', m), game.mode === m ? 'on' : ''))),
      host && el('div', { class: 'row' }, [null, 'cup', 'league'].map(f => btn(T(f || 'single'), () => setRoom('fmt', f), (game.fmt || null) === f ? 'on' : ''))),
      game.fmt && el('p', { class: 'ruletag' }, `🏆 ${T(game.fmt)} · ${n}/8`),
      !game.fmt && n === 4 && el('div', { class: 'row' }, [false, true].map(t => btn(T(t ? 'teams' : 'ffa'), () => setRoom('teams', t), !!game.teams === t ? 'on' : '', !host))),
      !game.fmt && n === 4 && game.teams && el('p', {}, `🔵 ${T('teamA')}: ${game.players[game.order[0]].name} + ${game.players[game.order[2]].name}`, el('br'), `🔴 ${T('teamB')}: ${game.players[game.order[1]].name} + ${game.players[game.order[3]].name}`)),
    el('div', { class: 'row' }, host ? btn(T('start'), () => change(v => { if (v.fmt) { if (v.order.length >= (v.fmt === 'cup' ? 4 : 3)) { v.status = 'check'; v.ok = { [v.host]: true }; v.checkAt = now(); } } else if (v.order.length > 1 && v.order.length <= 4) { v.teams = v.teams && v.order.length === 4; v.status = 'placing'; v.deadline = now() + PLACE * 1000; } }), 'primary', game.fmt ? n < (game.fmt === 'cup' ? 4 : 3) : n < 2 || n > 4)
      : el('p', {}, T('waitHost')), btn(T('leave'), leave)));
}
function compare() {
  const ps = game.order.map(u => game.players[u]).filter(Boolean);
  const rows = [['name', p => p.name], ['shotsN', p => p.shots || 0], ['acc', p => (p.shots ? Math.round(100 * (p.hits || 0) / p.shots) : 0) + '%'], ['sunkN', p => p.sunk || 0],
    ['longN', p => p.long || 0], ['timeN', p => (p.shots ? ((p.ms || 0) / p.shots / 1000).toFixed(1) : 0) + ' s'], ['mine', p => p.mines || 0]];
  return el('div', { class: 'card', style: 'overflow-x:auto' }, el('table', {}, rows.map(([k, f]) => el('tr', {}, el('td', {}, T(k)), ps.map(p => el('td', {}, String(f(p))))))));
}
function ending() {
  app.classList.remove('wide');
  const win = game.winners.includes(me());
  const rank = [...game.winners, ...(game.out || []).slice().reverse().filter(u => !game.winners.includes(u))];
  if (boardUnsub) boardUnsub();
  show(el('div', { class: 'trophy' }, win ? '🏆' : '🌊'), el('h2', {}, solo?.pass ? `${T('win')} ${game.players[game.winners[0]].name}` : T(win ? 'win' : 'lose')),
    compare(),
    el('div', { class: 'card' }, el('table', {}, rank.map((u, i) => game.players[u] && el('tr', { class: (u === me() ? 'me ' : '') + 'in', style: `animation-delay:${i * .25}s` },
      el('td', {}, game.winners.includes(u) ? '👑' : String(i + 1)), el('td', {}, ava(game.players[u].avatar), ' ' + game.players[u].name),
      el('td', {}, `🚢 ${game.players[u].sunk || 0}` + (solo ? '' : ` · +${E.points(game, u)}`)))))),
    E.bigWin(game, me()) && el('div', { class: 'ruletag' }, '🏅 ' + T('big')),
    el('div', { id: 'reveal', class: 'arena' }),
    online && user && liveBoard(),
    game.hub ? btn('🏆 ' + T('toHub'), toHub, 'primary') : el('div', { class: 'row' }, btn('🔁 ' + T('rematch'), rematch, 'primary'), btn(T('home'), home)));
}
function render() {
  if (!game) return;
  if (game.status === 'lobby') return lobby();
  const uid = me(), self = game.players[uid];
  if (game.status === 'over') return ending();
  if (game.status === 'tour') return tourScreen();
  if (game.status === 'check') {
    setTimeout(checkDone, 10500);
    return show(el('h2', {}, `⏳ ${Object.keys(game.ok || {}).length}/${game.order.length}`), btn('✅ ' + T('ready'), () => change(v => { if (v.status === 'check') { v.ok[me()] = true; if (v.order.every(u => v.ok[u])) finishCheck(v); } }), 'primary big', !!(game.ok || {})[me()]));
  }
  if (game.status === 'placing') {
    if (!self.ready && self.alive) return placing();
    return show(el('h2', {}, T('waiting')), timerBar(), playersRow(), board && el('div', { class: 'panel', style: 'margin:auto' }, grid({ items: board.items })), el('div', { class: 'row' }, btn(T('leave'), leave)));
  }
  app.classList.toggle('wide', true);
  const mine = self.alive && game.turn === uid, key = E.ruleKey(game);
  const to = self.alive ? E.target(game, uid) : null;
  const marks = game.marks || {}, wrecks = game.wrecks || {};
  const fresh = u => game.event && game.event.to === u ? (game.event.cells || '').split(',') : [];
  const others = game.order.filter(u => u !== uid && u !== to);
  const weapon = (k, icon) => el('button', { class: tool === k ? 'on' : '', disabled: !mine || !E.allowed(game, uid, k),
    onclick: () => { if (k === 'line' && tool === 'line') lineV = !lineV; if (k !== tool) aim = null; tool = k; if (k === 'shield') toast(T('pickShield')); render(); } },
    el('b', {}, icon), `${T(k)}${k === 'shot' ? '' : ' ×' + (self.inv[k] || 0)}`);
  if (mine && !E.allowed(game, uid, tool)) tool = ['shot', ...E.ROCKETS].find(t => E.allowed(game, uid, t)) || 'shot';
  if (!mine || tool === 'shot' || tool === 'shield') aim = null;
  const aimed = aim == null ? [] : E.area({ type: tool, cell: aim, v: lineV });
  const small = u => el('div', { class: 'panel side' }, el('h3', {}, ava(game.players[u].avatar), ' ' + game.players[u].name), grid({ marks: marks[u], wrecks: wrecks[u], fresh: fresh(u), look: game.players[u].avatar }));
  show(playersRow(), timerBar(),
    key && el('button', { class: 'ruletag', onclick: () => modal(ruleCard(key), 'alert') }, `${ruleInfo(key).icon} ${ruleInfo(key).name}`),
    el('h2', {}, !self.alive ? T('watch') : mine ? (game.pending ? T('flying') : '🎯 ' + T('aim', game.players[to].name)) : T('thinking', game.players[game.turn].name)),
    el('div', { class: 'arena' },
      to && el('div', { class: 'panel' }, el('h3', {}, ava(game.players[to].avatar), ' ' + game.players[to].name), grid({ marks: marks[to], wrecks: wrecks[to], look: game.players[to].avatar, onCell: onTarget, fresh: fresh(to), aimed }),
        mine && tool !== 'shot' && tool !== 'shield' && el('div', { class: 'row' }, aim == null ? el('span', { class: 'muted' }, T('aimHint'))
          : [btn('🔥 ' + T('fire'), () => onTarget(aim), 'primary'), btn('✕', () => { aim = null; tool = 'shot'; render(); })]),
        el('div', { class: 'weapons' }, weapon('shot', '🎯'), weapon('radar', '📡'), weapon('square', '💥'), weapon('line', lineV ? '↕🚀' : '↔🚀'), weapon('cross', '✳️'), weapon('shield', '🛡'))),
      self.alive && board && el('div', { class: 'panel' + (to ? ' side' : '') }, el('h3', {}, T('myBoard')), grid({ items: board.items, marks: marks[uid], fresh: fresh(uid), shield: board.shield, onCell: onMine })),
      others.length > 0 && el('div', { class: 'others' + (others.length === 1 ? ' one' : '') }, others.map(small))),
    el('div', { class: 'row' }, btn(T('leave'), leave)));
}

/* ---------- taymer ---------- */
let lastTick = 0;
setInterval(() => {
  if (!game || !['placing', 'playing'].includes(game.status)) return;
  const total = game.status === 'placing' ? PLACE : E.turnTime(game, TURN), left = Math.max(0, game.deadline - now());
  const bar = document.getElementById('timer');
  if (bar) { bar.firstChild.style.width = Math.min(100, left / total / 10) + '%'; bar.classList.toggle('low', left < 8000); }
  const sec = Math.ceil(left / 1000), uid = me();
  if (game.status === 'playing' && game.turn === uid && sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; play('tick'); }
  if (solo?.cover) return;
  if (solo?.pass && game.status === 'playing' && game.turn !== uid && now() >= solo.wait + 300) return handover(game.turn);
  if (solo && !solo.pass && game.status === 'playing' && game.turn !== 'me' && now() >= solo.wait + 500 && modalBox.hidden) return botMove();
  if (game.status === 'placing') {
    if (left === 0 && game.players[uid].alive && !game.players[uid].ready) {
      if (!board || board.items.length < E.used(game).length) board = E.randomBoard(undefined, E.used(game));
      ready();
    } else if (!solo && now() > game.deadline + GRACE)
      change(v => { if (v.status === 'placing') v.order.filter(u => v.players[u].alive && !v.players[u].ready).forEach(u => removePlayer(v, u)); });
    return;
  }
  const p = game.pending;
  if (p) {
    if (!solo && p.to !== uid && now() - p.at > GRACE) change(v => { if (v.pending && v.pending.id === p.id) removePlayer(v, p.to); });
    return;
  }
  if (now() > game.deadline + (game.turn === uid ? 0 : 4000)) {
    const turn = game.turn, deadline = game.deadline;
    tool = 'shot';
    change(v => {
      if (v.status !== 'playing' || v.turn !== turn || v.deadline !== deadline || v.pending) return;
      const pl = v.players[turn];
      pl.idle = (pl.idle || 0) + 1;
      if (pl.idle >= 3) removePlayer(v, turn); else E.advance(v, now(), TURN);
    });
  }
}, 250);

/* ---------- ishga tushirish ---------- */
redraw();
if (online) {
  firebase.initializeApp(cfg);
  auth = firebase.auth(); db = firebase.database();
  db.ref('.info/serverTimeOffset').on('value', s => offset = s.val() || 0);
  auth.onAuthStateChanged(async u => {
    if (u && !u.displayName) return;
    user = u;
    if (u) {
      const saved = (await db.ref('users/' + u.uid).once('value')).val();
      if (saved && saved.stats) profile = Object.assign(blank(), saved);
      else if (!profile.name) profile.name = u.displayName;
      const total = (await db.ref(`scores/all/all/${u.uid}/pts`).once('value')).val() || 0;
      profile.stats.pts = Math.max(myPts(), total);        // avvalgi ochkolar ham hisobga olinadi
      store.set('profile', profile);
    }
    if (game) return;
    const last = store.get('room');
    if (u && last) {
      const v = (await db.ref('rooms/' + last).once('value')).val();
      if (v && v.players && v.players[u.uid] && v.status !== 'over') return enter(last);
    }
    redraw();
  });
}
})();
