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
let lang = store.get('lang') || 0, muted = !!store.get('muted');
const blank = () => ({ name: '', avatar: { color: 0, hat: 1, face: 0 }, stats: { games: 0, wins: 0, shots: 0, hits: 0, sunk: 0 } });
let profile = Object.assign(blank(), store.get('profile'));
let setup = Object.assign({ mode: 'classic', bots: 1, teams: false }, store.get('setup'));

const T = (k, ...a) => (window.I18N[k] ? window.I18N[k][lang] : k).replace(/\{(\d)\}/g, (_, i) => a[i]);
const now = () => Date.now() + offset;
const me = () => solo ? 'me' : user && user.uid;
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
const showRules = () => modal([el('h2', {}, T('rules')), [1, 2, 3, 4, 5, 6, 7].map(i => el('p', {}, T('r' + i)))]);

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
  if (game) render(); else ({ home, bots: botsPage, friends: friendsPage, profile: profilePage }[page] || home)();
}
function reset(name) {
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
    btn('🏆 ' + T('leaders'), leadersModal)));
}
function modePicker(refresh) {
  return el('div', { class: 'row' }, ['classic', 'random'].map(m => el('button', { class: 'tile' + (setup.mode === m ? ' on' : ''),
    onclick: () => { setup.mode = m; store.set('setup', setup); refresh(); } }, (m === 'classic' ? '⚓ ' : '🎲 ') + T(m), el('small', {}, T(m + 'D')))));
}
function botsPage() {
  reset('bots');
  const set = (k, v) => { setup[k] = v; store.set('setup', setup); botsPage(); };
  show(el('h2', {}, '🤖 ' + T('bots')), el('div', { class: 'card' }, modePicker(botsPage),
    el('h3', {}, T('opp')), el('div', { class: 'row' }, [1, 2, 3].map(n => btn(String(n), () => set('bots', n), setup.bots === n ? 'on' : ''))),
    setup.bots === 3 && el('div', { class: 'row' }, btn(T('ffa'), () => set('teams', false), setup.teams ? '' : 'on'), btn(T('teams'), () => set('teams', true), setup.teams ? 'on' : '')),
    el('div', { class: 'row' }, btn(T('play'), startSolo, 'primary'))), btn(T('back'), home));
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
        el('button', { class: 'swatch', style: `background:${c};border-width:${a.color === i ? 4 : 1}px`, 'aria-label': T('color') + ' ' + (i + 1), onclick: () => pick('color', i) }))),
      el('h3', {}, T('hat')), opts('hat', 4), el('h3', {}, T('face')), opts('face', 4)),
    el('div', { class: 'card stats' }, [[T('games'), s.games], [T('wins'), s.wins], [T('acc'), (s.shots ? Math.round(100 * s.hits / s.shots) : 0) + '%'], [T('sunkN'), s.sunk]]
      .map(([t, v]) => el('div', {}, t, el('b', {}, String(v))))),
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
  const uid = me(), p = game.players[uid], win = game.winners.includes(uid) ? 1 : 0, gid = game.id;
  if (store.get('counted') !== gid) {
    store.set('counted', gid);
    const s = profile.stats;
    s.games++; s.wins += win; s.shots += p.shots || 0; s.hits += p.hits || 0; s.sunk += p.sunk || 0;
    saveProfile();
  }
  if (solo) return;                                           // kompyuter bilan o'yinga reyting ochkosi yo'q
  const pts = E.points(game, uid);
  const claim = await db.ref(`claimed/${uid}/${gid}`).transaction(v => v ? undefined : true);
  if (!claim.committed) return;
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
      return { created: at, host: user.uid, status: 'lobby', mode: setup.mode, teams: false, seed: at % 1e9, order: [user.uid], players: { [user.uid]: newPlayer(myName(), profile.avatar) } };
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
    if (v.status !== 'lobby' || v.order.length >= 4) return;
    v.players[user.uid] = newPlayer(myName(), profile.avatar); v.order.push(user.uid);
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
    } else if (v.status !== 'over') removePlayer(v, uid);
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
  if (v.status === 'placing' && v.order.filter(u => v.players[u].alive).every(u => v.players[u].ready)) E.start(v, now(), TURN);
}
function change(fn) {
  if (solo) { fn(game); onChange(); return Promise.resolve(); }
  return ref.transaction(v => { if (!v) return v; fn(v); return v; });
}

/* ---------- kompyuter ---------- */
function startSolo() {
  reset('room'); clearRun();
  solo = { boards: {}, wait: 0 };
  const n = setup.bots;
  game = { id: 'solo' + Date.now(), status: 'placing', mode: setup.mode, teams: n === 3 && setup.teams, seed: Date.now() % 1e9,
    order: ['me'], players: { me: newPlayer(myName(), profile.avatar) }, deadline: now() + PLACE * 1000 };
  for (let i = 1; i <= n; i++) {
    const u = 'bot' + i;
    game.order.push(u); game.players[u] = { ...newPlayer('Robot ' + i, { color: i, hat: (i + 1) % 4, face: i }), ready: true };
    solo.boards[u] = E.randomBoard();
  }
  onChange();
}
const pickOne = a => a[Math.floor(Math.random() * a.length)];
function botMove() {
  const bot = game.turn, to = E.target(game, bot);
  const marks = (game.marks || {})[to] || {}, free = [...Array(100).keys()].filter(i => !E.fired(marks[i]));
  const found = free.filter(i => marks[i] === 'found');
  const near = free.filter(i => [i - 10, i + 10, i % 10 ? i - 1 : -1, i % 10 < 9 ? i + 1 : -1].some(j => marks[j] === 'hit'));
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
    const b = shot.to === 'me' ? board : solo.boards[shot.to];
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
    const b = !solo || u === 'me' ? board : solo.boards[u];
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
    : e.hit ? ['hit', T(mine && !E.rule(game).shots && E.rule(game).again !== false ? 'hit' : 'hitO')] : e.shielded ? ['radar', T('shieldMsg')] : ['miss', T('miss')];
  play(sound); toast(`${who} → ${where}: ${text}${e.drift ? ' · ' + T('drift') : ''}`);
  if (e.to === me() && (e.hit || e.boom)) { app.classList.add('shake'); setTimeout(() => app.classList.remove('shake'), 450); if (navigator.vibrate) try { navigator.vibrate(200); } catch {} }
}
function announceRule() {
  const key = E.ruleKey(game);
  if (game.status !== 'playing' || !key || game.rule.id === lastRule) return;
  lastRule = game.rule.id; tool = 'shot'; play('rule');
  modal(ruleCard(key, true), 'alert', 6000);
}
const ruleInfo = key => ({ icon: RULES.RULEBOOK[key].icon, name: RULES.RULEBOOK[key].name[lang], text: RULES.describe(key, lang) });
function ruleCard(key, isNew) {
  const r = ruleInfo(key);
  return [isNew && el('h2', {}, '⚠ ' + T('cond')), el('b', {}, r.icon), el('h2', {}, r.name), el('p', {}, r.text)];
}

function onChange() {
  announce(); announceRule();
  if (game.status === 'playing' && game.turn === me() && lastTurn !== me()) play('turn');
  lastTurn = game.turn;
  if (game.status === 'over' && !over) {
    over = true; modalBox.hidden = true;
    const win = game.winners.includes(me());
    play(win ? 'win' : 'lose'); if (win) confetti();
    saveResult().catch(() => toast(T('netErr')));
    drawHeader(); render(); return;
  }
  if (over) return;                              // yakuniy oyna bir marta chiziladi, reyting jonli yangilanadi
  drawHeader(); render(); answer(); spy();
}
function confetti() {
  for (let i = 0; i < 70; i++) {
    const c = el('div', { class: 'confetti', style: `left:${Math.random() * 100}vw;background:${pickOne(['#c9302c', '#1d3f8f', '#ffd23f', '#2e9e5b'])};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random()}s` });
    document.body.append(c); setTimeout(() => c.remove(), 5500);
  }
}

/* ---------- doska ---------- */
function pieceNode(s, cls) {
  const cols = s.cells.map(i => i % 10), rows = s.cells.map(i => Math.floor(i / 10));
  const c = Math.min(...cols), r = Math.min(...rows), w = Math.max(...cols) - c + 1, h = Math.max(...rows) - r + 1;
  const art = s.t === 'plane' ? ART.plane() : s.t === 'mine' ? ART.mine() : ART.ship(s.cells.length, h > 1);
  return el('div', { class: 'piece ' + cls, style: `grid-column:${c + 2}/span ${w};grid-row:${r + 2}/span ${h}`, html: art });
}
function grid({ items, wrecks, marks = {}, onCell, fresh = [], shield, selected, aimed = [] }) {
  const g = el('div', { class: 'board' });
  const at = (r, c) => `grid-row:${r + 1};grid-column:${c + 1}`;
  g.append(el('div', { style: at(0, 0) }));
  [...E.LETTERS].forEach((l, c) => g.append(el('div', { class: 'lab', style: at(0, c + 1) }, l)));
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10), c = i % 10;
    if (!c) g.append(el('div', { class: 'lab', style: at(r + 1, 0) }, String(r + 1)));
    g.append(el('button', { class: 'c', style: at(r + 1, c + 1), 'aria-label': E.name(i), 'data-i': i, onclick: onCell && (() => onCell(i)) }));
  }
  for (const s of items || []) g.append(pieceNode(s, (shield === s.k ? 'shielded ' : '') + (selected === s.k ? 'sel' : '')));
  for (const [k, cells] of Object.entries(wrecks || {})) if (cells && !items) g.append(pieceNode({ t: E.PIECES[k].t, cells: Object.values(cells) }, 'wreck'));
  for (const [i, m] of Object.entries(marks)) if (m) g.append(el('div', { class: `fx ${m}${fresh.includes(i) ? ' new' : ''}`, style: at(Math.floor(i / 10) + 1, i % 10 + 1) }));
  for (const i of aimed) g.append(el('div', { class: 'fx aim', style: at(Math.floor(i / 10) + 1, i % 10 + 1) }));
  return g;
}

/* ---------- joylash ---------- */
function placing() {
  if (!board) board = E.randomBoard();
  const left = E.PIECES.map((p, k) => k).filter(k => !board.items.some(s => s.k === k));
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
    el('div', { class: 'row' }, btn(T('auto'), () => { board = E.randomBoard(); sel = null; render(); }), btn(T('clear'), () => { board.items = []; sel = null; render(); })),
    el('div', { class: 'row' }, btn('⚔ ' + T('ready'), ready, 'primary', left.length > 0), btn(T('leave'), leave)));
}
function ready() {
  board.hits = {}; saveBoard(); sel = null;
  const uid = me();
  change(v => { if (v.status !== 'placing') return; v.players[uid].ready = true; maybeBegin(v); });
}

/* ---------- ekranlar ---------- */
const timerBar = () => el('div', { class: 'timer', id: 'timer' }, el('i'));
const teamClass = u => !game.teams ? '' : game.order.indexOf(u) % 2 ? ' tB' : ' tA';
function playersRow() {
  return el('div', { class: 'row players' }, game.order.map(u => {
    const p = game.players[u];
    return el('span', { class: (!p.alive ? 'out' : game.status === 'playing' && game.turn === u ? 'turn' : '') + teamClass(u) },
      ava(p.avatar), (u === me() ? '⭐ ' : '') + p.name + (p.skip ? ' 💤' : ''));
  }));
}
function lobby() {
  const host = game.host === me(), n = game.order.length;
  const setRoom = (k, v) => change(r => { r[k] = v; });
  show(el('h2', {}, T('code')), el('div', { class: 'code' }, code), el('p', { class: 'muted' }, T('share')), playersRow(),
    el('div', { class: 'card' }, el('p', {}, (game.mode === 'random' ? '🎲 ' : '⚓ ') + T(game.mode)),
      host && el('div', { class: 'row' }, ['classic', 'random'].map(m => btn(T(m), () => setRoom('mode', m), game.mode === m ? 'on' : ''))),
      n === 4 && el('div', { class: 'row' }, [false, true].map(t => btn(T(t ? 'teams' : 'ffa'), () => setRoom('teams', t), !!game.teams === t ? 'on' : '', !host))),
      n === 4 && game.teams && el('p', {}, `🔵 ${T('teamA')}: ${game.players[game.order[0]].name} + ${game.players[game.order[2]].name}`, el('br'), `🔴 ${T('teamB')}: ${game.players[game.order[1]].name} + ${game.players[game.order[3]].name}`)),
    el('div', { class: 'row' }, host ? btn(T('start'), () => change(v => { if (v.order.length > 1) { v.teams = v.teams && v.order.length === 4; v.status = 'placing'; v.deadline = now() + PLACE * 1000; } }), 'primary', n < 2)
      : el('p', {}, T('waitHost')), btn(T('leave'), leave)));
}
function ending() {
  app.classList.remove('wide');
  const win = game.winners.includes(me());
  const rank = [...game.winners, ...(game.out || []).slice().reverse().filter(u => !game.winners.includes(u))];
  if (boardUnsub) boardUnsub();
  show(el('div', { class: 'trophy' }, win ? '🏆' : '🌊'), el('h2', {}, T(win ? 'win' : 'lose')),
    el('div', { class: 'card' }, el('table', {}, rank.map((u, i) => game.players[u] && el('tr', { class: (u === me() ? 'me ' : '') + 'in', style: `animation-delay:${i * .25}s` },
      el('td', {}, game.winners.includes(u) ? '👑' : String(i + 1)), el('td', {}, ava(game.players[u].avatar), ' ' + game.players[u].name),
      el('td', {}, `🚢 ${game.players[u].sunk || 0}` + (solo ? '' : ` · +${E.points(game, u)}`)))))),
    online && user && liveBoard(),
    btn(T('home'), () => solo ? home() : leaveLocal(), 'primary'));
}
function render() {
  if (!game) return;
  if (game.status === 'lobby') return lobby();
  const uid = me(), self = game.players[uid];
  if (game.status === 'over') return ending();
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
  const small = u => el('div', { class: 'panel side' }, el('h3', {}, ava(game.players[u].avatar), ' ' + game.players[u].name), grid({ marks: marks[u], wrecks: wrecks[u], fresh: fresh(u) }));
  show(playersRow(), timerBar(),
    key && el('button', { class: 'ruletag', onclick: () => modal(ruleCard(key), 'alert') }, `${ruleInfo(key).icon} ${ruleInfo(key).name}`),
    el('h2', {}, !self.alive ? T('watch') : mine ? (game.pending ? T('flying') : '🎯 ' + T('aim', game.players[to].name)) : T('thinking', game.players[game.turn].name)),
    el('div', { class: 'arena' },
      to && el('div', { class: 'panel' }, el('h3', {}, ava(game.players[to].avatar), ' ' + game.players[to].name), grid({ marks: marks[to], wrecks: wrecks[to], onCell: onTarget, fresh: fresh(to), aimed }),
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
  if (solo && game.status === 'playing' && game.turn !== 'me' && now() >= solo.wait + 500 && modalBox.hidden) return botMove();
  if (game.status === 'placing') {
    if (left === 0 && game.players[uid].alive && !game.players[uid].ready) {
      if (!board || board.items.length < E.PIECES.length) board = E.randomBoard();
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
