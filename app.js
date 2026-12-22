(() => {
const TURN = 30, PLACE = 90, GRACE = 20000;
const app = document.getElementById('app');
const cfg = window.FIREBASE_CONFIG || {};
const online = !!(cfg.apiKey && cfg.databaseURL && window.firebase);
let db, auth, user = null, offset = 0;
let screen = 'menu', game = null, board = null, code = null, ref = null, solo = null;
let tool = 'shot', pick = null, vertical = false, lastEvent = null, over = false;

const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }
};
const now = () => Date.now() + offset;
const me = () => solo ? 'me' : user.uid;
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- ovoz (fayl kerak emas) ---------- */
let ac, muted = store.get('muted') === '1';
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
  plane: () => tone(900, 120, 1, 'sawtooth'),
  turn: () => { tone(660, 660, .12); tone(880, 880, .15, 'sine', .13); },
  tick: () => tone(1000, 900, .05, 'square', 0, .08),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .25, 'triangle', i * .18)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f, .35, 'triangle', i * .25))
};
const play = k => { if (!muted) try { SOUND[k](); } catch {} };
const muteBtn = document.getElementById('mute');
muteBtn.textContent = muted ? '🔇' : '🔊';
muteBtn.onclick = () => { muted = !muted; store.set('muted', muted ? '1' : '0'); muteBtn.textContent = muted ? '🔇' : '🔊'; };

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
    else if (attrs[k] !== false && attrs[k] != null) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
  }
  n.append(...kids.flat().filter(x => x != null && x !== false));
  return n;
}
const btn = (text, onclick, cls, disabled) => el('button', { onclick, class: cls, disabled }, text);
const show = (...nodes) => app.replaceChildren(...nodes.flat().filter(Boolean));

function grid({ items, marks = {}, small, onCell, fresh }) {
  const g = el('div', { class: 'board' + (small ? ' small' : '') }, el('div'));
  for (const l of E.LETTERS) g.append(el('div', { class: 'lab' }, l));
  for (let i = 0; i < 100; i++) {
    if (i % 10 === 0) g.append(el('div', { class: 'lab' }, String(i / 10 + 1)));
    const s = (items || []).find(x => x.cells.includes(i));
    let cls = 'c';
    if (s) cls += s.t === 'mine' ? ' mine' : ' ship' + (s.t === 'plane' && s.cells[0] === i ? ' plane' : '');
    if (marks[i]) cls += ' ' + marks[i] + (fresh === i ? ' new' : '');
    g.append(el('button', { class: cls, 'aria-label': E.name(i), 'data-i': i, onclick: onCell && (() => onCell(i)) }));
  }
  return g;
}

/* ---------- kirish va menyu ---------- */
function menu() {
  screen = 'menu'; game = null; solo = null; code = null;
  const bots = el('select', { id: 'bots' }, [1, 2, 3].map(n => el('option', { value: n }, n + ' ta raqib')));
  const input = el('input', { id: 'code', inputmode: 'numeric', maxlength: 4, placeholder: 'Xona kodi', size: 9 });
  show(
    el('div', { class: 'card stack' }, el('h2', {}, '🤖 Kompyuterga qarshi'), bots,
      btn("O'ynash", () => startSolo(+bots.value), 'primary')),
    !online ? el('p', { class: 'muted' }, "Onlayn xonalar va reyting uchun Firebase'ni ulang (README.md).")
      : !user ? loginCard()
      : el('div', { class: 'card stack' }, el('h2', {}, '⚓ Salom, ' + user.displayName),
          btn('Xona ochish', createRoom, 'primary'), input,
          btn('Kod bilan kirish', () => joinRoom(input.value.trim())),
          btn('🏆 Reyting', () => rating('day')),
          btn('Akkauntdan chiqish', () => auth.signOut())),
    el('details', { class: 'card' }, el('summary', {}, "O'yin qoidalari"),
      ['Har kim faqat o\'zidan keyingi o\'yinchiga otadi.', 'Tegsangiz, yana otasiz. Navbatga 30 soniya.',
       '💣 Minaga tushsangiz, keyingi navbat kuyadi.', '✈ Samolyotning markaziga tegsangiz, butunlay qulaydi.',
       '📡 Radar: 3×3 maydonda nishon bormi (1 marta).', '🚀 Raketa: 2×2 katakni uradi (1 marta).',
       '🛡 Qalqon: kemangizga tegadigan keyingi zarbani qaytaradi (1 marta).'].map(t => el('p', {}, t)))
  );
}
function loginCard() {
  const nick = el('input', { id: 'nick', placeholder: 'Taxallus (lotincha)', autocomplete: 'username', maxlength: 16 });
  const pass = el('input', { id: 'pass', type: 'password', placeholder: 'Parol (kamida 6 belgi)', autocomplete: 'current-password' });
  const go = async isNew => {
    const n = nick.value.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) return toast('Taxallus: 3–16 ta lotin harfi yoki raqam');
    const mail = n.toLowerCase() + '@dengizjangi.example';
    try {
      if (isNew) {
        const c = await auth.createUserWithEmailAndPassword(mail, pass.value);
        await c.user.updateProfile({ displayName: n });
        await db.ref('users/' + c.user.uid).set({ name: n });
        user = auth.currentUser; menu();
      } else await auth.signInWithEmailAndPassword(mail, pass.value);
    } catch (e) {
      toast(e.code === 'auth/email-already-in-use' ? 'Bu taxallus band' :
            e.code === 'auth/weak-password' ? 'Parol juda qisqa' : "Kirib bo'lmadi. Taxallus yoki parolni tekshiring.");
    }
  };
  return el('div', { class: 'card stack' }, el('h2', {}, 'Onlayn o\'ynash'), nick, pass,
    btn('Kirish', () => go(false), 'primary'), btn("Yangi akkaunt ochish", () => go(true)));
}

/* ---------- reyting ---------- */
function periods() {
  const d = new Date(now() + 5 * 3600e3);               // Toshkent vaqti
  const day = d.toISOString().slice(0, 10);
  const monday = new Date(d); monday.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return { day, week: monday.toISOString().slice(0, 10), all: 'all' };
}
async function rating(period) {
  screen = 'rating';
  const snap = await db.ref(`scores/${period}/${periods()[period]}`).orderByChild('pts').limitToLast(20).once('value');
  const rows = [];
  snap.forEach(c => { rows.unshift({ uid: c.key, ...c.val() }); });
  show(el('h2', {}, '🏆 Reyting'),
    el('div', { class: 'row' }, [['day', 'Bugun'], ['week', 'Hafta'], ['all', 'Umumiy']].map(([k, t]) => btn(t, () => rating(k), k === period ? 'on' : ''))),
    el('div', { class: 'card' }, rows.length ? el('table', {}, rows.map((r, i) =>
      el('tr', { class: r.uid === user.uid ? 'me' : '' }, el('td', {}, ['🥇', '🥈', '🥉'][i] || String(i + 1)),
        el('td', {}, r.name), el('td', {}, `${r.pts} ochko · ${r.wins || 0} g'alaba`)))) : "Hali o'yin yo'q. Birinchi bo'ling!"),
    btn('Orqaga', menu));
}
async function saveScore() {
  const uid = user.uid, gameId = game.id, pts = E.points(game, uid), win = game.winner === uid ? 1 : 0;
  const claim = await db.ref(`claimed/${uid}/${gameId}`).transaction(v => v ? undefined : true);
  if (!claim.committed) return;
  for (const [p, key] of Object.entries(periods()))
    await db.ref(`scores/${p}/${key}/${uid}`).transaction(v => ({ name: user.displayName, pts: ((v && v.pts) || 0) + pts, wins: ((v && v.wins) || 0) + win }));
}

/* ---------- xona ---------- */
const newPlayer = name => ({ name, alive: true, ready: false, sunk: 0, idle: 0 });
async function createRoom() {
  for (let n = 0; n < 30; n++) {
    const c = String(1000 + Math.floor(Math.random() * 9000)), at = now();
    const r = await db.ref('rooms/' + c).transaction(v => {
      if (v && at - v.created < 3 * 3600e3) return;       // band
      return { created: at, host: user.uid, status: 'lobby', order: [user.uid], players: { [user.uid]: newPlayer(user.displayName) } };
    });
    if (r.committed) return enter(c);
  }
  toast("Bo'sh kod topilmadi, qayta urinib ko'ring");
}
async function joinRoom(c) {
  if (!/^\d{4}$/.test(c)) return toast('Kod 4 ta raqamdan iborat');
  const found = await db.ref('rooms/' + c).once('value');
  if (!found.exists()) return toast('Bunday xona yo\'q');
  const r = await db.ref('rooms/' + c).transaction(v => {
    if (!v) return v;
    if (v.players[user.uid]) return v;
    if (v.status !== 'lobby' || v.order.length >= 4) return;
    v.players[user.uid] = newPlayer(user.displayName); v.order.push(user.uid);
    return v;
  });
  if (!r.committed || !r.snapshot.exists()) return toast("Xona to'la yoki o'yin boshlangan");
  enter(c);
}
async function enter(c) {
  code = c; solo = null; board = null; over = false; lastEvent = null; pick = null; tool = 'shot';
  store.set('room', c);
  const saved = await db.ref(`boards/${c}/${user.uid}`).once('value');
  const val = saved.val();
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
function leaveLocal() { if (ref) ref.off(); ref = null; store.set('room', null); menu(); }
async function leave() {
  if (solo) return menu();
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
  const alive = v.order.filter(u => v.players[u].alive);
  if (v.status === 'placing' && alive.every(u => v.players[u].ready)) {
    v.status = 'playing'; v.turn = alive[0]; v.deadline = now() + TURN * 1000;
  }
}

/* Onlayn bo'lsa transaction, kompyuter rejimida oddiy o'zgartirish */
function change(fn) {
  if (solo) { fn(game); onChange(); return Promise.resolve(); }
  return ref.transaction(v => { if (!v) return v; fn(v); return v; });
}

/* ---------- kompyuter rejimi ---------- */
function startSolo(n) {
  solo = { boards: {}, wait: 0 }; over = false; lastEvent = null; pick = null; board = null; tool = 'shot';
  game = { id: 'solo', status: 'placing', order: ['me'], players: { me: newPlayer('Siz') }, deadline: now() + PLACE * 1000 };
  for (let i = 1; i <= n; i++) {
    const u = 'bot' + i;
    game.order.push(u); game.players[u] = { ...newPlayer('Robot ' + i), ready: true };
    solo.boards[u] = E.randomBoard();
  }
  onChange();
}
function botMove() {
  const bot = game.turn, to = E.nextAlive(game.order, game.players, bot);
  const marks = (game.marks || {})[to] || {}, free = [...Array(100).keys()].filter(i => !marks[i]);
  const near = free.filter(i => [i - 10, i + 10, i % 10 ? i - 1 : -1, i % 10 < 9 ? i + 1 : -1].some(j => marks[j] === 'hit'));
  const pool = near.length ? near : free;
  fire({ from: bot, to, type: 'shot', cell: pool[Math.floor(Math.random() * pool.length)], id: now() });
}

/* ---------- zarba ---------- */
function fire(shot) {
  if (solo) {
    const b = shot.to === 'me' ? board : solo.boards[shot.to];
    const res = E.resolve(b, shot, (game.marks || {})[shot.to] || {});
    solo.wait = now() + 900;
    return change(g => { g.players[shot.from].idle = 0; E.apply(g, shot, res, now(), TURN); });
  }
  return change(v => {
    if (v.status !== 'playing' || v.turn !== shot.from || v.pending) return;
    v.pending = { ...shot, at: now() }; v.players[shot.from].idle = 0;
  });
}
function onCell(i) {
  if (game.status !== 'playing' || game.turn !== me() || game.pending) return;
  if (solo && now() < solo.wait) return;
  const to = E.nextAlive(game.order, game.players, me());
  if (tool === 'shot' && ((game.marks || {})[to] || {})[i]) return toast('Bu katakka otilgan');
  const type = tool; tool = 'shot';
  if (type !== 'shot') { board.used = board.used || {}; board.used[type] = true; saveBoard(); }
  fire({ from: me(), to, type, cell: i, id: now() });
}
/* O'zimga otilgan zarbani faqat mening telefonim hisoblaydi: maydonim raqibga ko'rinmaydi */
let resolving = null;
async function answer() {
  const p = game.pending;
  if (solo || !p || p.to !== user.uid || !board || resolving === p.id) return;
  resolving = p.id;
  const copy = clone(board), res = E.resolve(copy, p, (game.marks || {})[user.uid] || {});
  const r = await ref.transaction(v => {
    if (!v) return v;
    if (!v.pending || v.pending.id !== p.id) return;
    E.apply(v, p, res, now(), TURN);
    return v;
  });
  if (r.committed) { board = copy; saveBoard(); render(); }
}

function announce() {
  const e = game.event;
  if (!e || e.id === lastEvent) return;
  lastEvent = e.id;
  const who = game.players[e.from].name, where = E.name(e.cell);
  if (e.type === 'radar') {
    play('radar');
    if (e.from === me()) toast(`📡 ${where} atrofida: ${e.radar ? 'nishon BOR!' : 'hech narsa yo\'q'}`);
    else toast(`📡 ${who} radar ishlatdi`);
    return;
  }
  const [sound, text] = e.sunk ? (e.sunk.includes('plane') ? ['plane', '✈ Samolyot qulatildi!'] : ['sunk', "🚢 Cho'kdi!"])
    : e.boom ? ['hit', '💣 Mina! Navbat kuydi'] : e.shielded ? ['radar', '🛡 Qalqon qaytardi!']
    : e.hit ? ['hit', '🔥 Yarador!'] : ['miss', "💦 Yo'q"];
  play(sound); toast(`${who} → ${where}: ${text}`);
  if (e.to === me() && (e.hit || e.boom)) { app.classList.add('shake'); setTimeout(() => app.classList.remove('shake'), 450); }
}

let lastTurn = null;
function onChange() {
  if (game.status === 'playing' || game.status === 'over') announce();
  if (game.status === 'playing' && game.turn === me() && lastTurn !== me()) play('turn');
  lastTurn = game.turn;
  if (game.status === 'over' && !over) {
    over = true; play(game.winner === me() ? 'win' : 'lose');
    if (!solo) saveScore().catch(() => toast("Ochkoni saqlab bo'lmadi"));
  }
  render();
  answer();
}

/* ---------- joylash ---------- */
function placing() {
  if (!board) board = E.randomBoard();
  const left = E.PIECES.map((p, k) => ({ p, k })).filter(x => !board.items.some(s => s.k === x.k));
  if (pick == null || !left.some(x => x.k === pick)) pick = left.length ? left[0].k : null;
  const label = p => p.t === 'mine' ? '💣' : p.t === 'plane' ? '✈' : '■'.repeat(p.n);
  const tap = i => {
    const at = board.items.findIndex(s => s.cells.includes(i));
    if (at >= 0) { pick = board.items[at].k; board.items.splice(at, 1); return render(); }
    if (pick == null) return;
    const p = E.PIECES[pick], cells = E.shape(p, i, vertical);
    if (!E.fits(board.items, cells)) return toast("Bu yerga sig'maydi: bo'laklar tegmasligi kerak");
    board.items.push({ t: p.t, k: pick, cells }); pick = null; render();
  };
  show(el('h2', {}, 'Flotingizni joylang'),
    !solo && el('p', { class: 'muted' }, 'Xona ' + code),
    timerBar(), grid({ items: board.items, onCell: tap }),
    el('p', { class: 'muted' }, 'Kemani olish uchun ustiga bosing, keyin yangi joyni tanlang.'),
    el('div', { class: 'row' }, left.map(x => btn(label(x.p), () => { pick = x.k; render(); }, pick === x.k ? 'on' : ''))),
    el('div', { class: 'row' },
      btn(vertical ? '↕ Tik' : '↔ Yotiq', () => { vertical = !vertical; render(); }),
      btn('🎲 Tasodifiy', () => { board = E.randomBoard(); render(); }),
      btn('Tozalash', () => { board.items = []; render(); })),
    el('div', { class: 'row' }, btn('⚔ Tayyorman', ready, 'primary', left.length > 0), btn('Chiqish', leave)));
}
function ready() {
  saveBoard();
  const uid = me();
  change(v => { if (v.status !== 'placing') return; v.players[uid].ready = true; maybeBegin(v); });
}

/* ---------- ekranlar ---------- */
function timerBar() { return el('div', { class: 'timer', id: 'timer' }, el('i')); }
function playersRow() {
  return el('div', { class: 'row players' }, game.order.map(u => {
    const p = game.players[u];
    return el('span', { class: !p.alive ? 'out' : game.turn === u ? 'turn' : '' }, (u === me() ? '⭐ ' : '') + p.name + (p.skip ? ' 💤' : ''));
  }));
}
function render() {
  if (!game) return;
  screen = game.status;
  const uid = me(), self = game.players[uid];
  if (game.status === 'lobby') {
    const host = game.host === uid;
    return show(el('h2', {}, 'Xona kodi'), el('div', { class: 'code' }, code),
      el('p', { class: 'muted' }, "Kodni do'stlaringizga yuboring (2–4 kishi)."),
      el('div', { class: 'card' }, game.order.map(u => el('p', {}, '⚓ ' + game.players[u].name))),
      el('div', { class: 'row' },
        host ? btn('Boshlash', () => change(v => { if (v.order.length > 1) { v.status = 'placing'; v.deadline = now() + PLACE * 1000; } }), 'primary', game.order.length < 2)
             : el('p', {}, 'Xona egasi boshlashini kuting…'),
        btn('Chiqish', leave)));
  }
  if (game.status === 'placing') {
    if (!self.ready && self.alive) return placing();
    return show(el('h2', {}, 'Raqiblar joylashtiryapti…'), timerBar(), playersRow(), board && grid({ items: board.items }), el('div', { class: 'row' }, btn('Chiqish', leave)));
  }
  if (game.status === 'over') {
    const ranking = [game.winner, ...(game.out || []).slice().reverse().filter(u => u !== game.winner)];
    return show(el('h2', {}, game.winner === uid ? "🏆 G'alaba!" : 'O\'yin tugadi'),
      el('div', { class: 'card' }, el('table', {}, ranking.map((u, i) => game.players[u] && el('tr', { class: u === uid ? 'me' : '' },
        el('td', {}, String(i + 1)), el('td', {}, game.players[u].name), el('td', {}, solo ? '' : '+' + E.points(game, u)))))),
      solo && el('p', { class: 'muted' }, "Kompyuter bilan o'yinga ochko berilmaydi."),
      btn('Bosh menyu', () => solo ? menu() : leaveLocal(), 'primary'));
  }
  const mine = self.alive && game.turn === uid;
  const target = E.nextAlive(game.order, game.players, self.alive ? uid : game.turn);
  const used = (board && board.used) || {};
  const marks = game.marks || {};
  const fresh = u => game.event && game.event.to === u && game.event.type !== 'radar' ? game.event.cell : -1;
  const power = (key, text) => btn(text, () => { tool = tool === key ? 'shot' : key; render(); }, tool === key ? 'on' : '', !mine || !!used[key]);
  show(playersRow(), timerBar(),
    el('h2', {}, !self.alive ? 'Floting cho\'kdi. Tomosha qiling' : mine ? (game.pending ? 'Zarba uchyapti…' : `🎯 Nishon: ${game.players[target].name}`) : `${game.players[game.turn].name} o'ylayapti…`),
    self.alive && grid({ marks: marks[target], onCell, fresh: fresh(target) }),
    self.alive && el('div', { class: 'row' }, power('radar', '📡 Radar'), power('rocket', '🚀 Raketa'),
      btn(board && board.shield ? '🛡 Yoqilgan' : '🛡 Qalqon', () => { board.shield = true; board.used = { ...used, shield: true }; saveBoard(); play('radar'); render(); }, board && board.shield ? 'on' : '', !mine || !!used.shield || !!game.pending)),
    el('h2', {}, 'Mening maydonim'),
    board && grid({ items: board.items, marks: marks[uid], small: true, fresh: fresh(uid) }),
    el('div', { class: 'row' }, btn('Taslim bo\'lish', leave)));
}

/* ---------- taymer ---------- */
let lastTick = 0;
setInterval(() => {
  if (!game || !['placing', 'playing'].includes(game.status)) return;
  const total = game.status === 'placing' ? PLACE : TURN;
  const left = Math.max(0, game.deadline - now());
  const bar = document.getElementById('timer');
  if (bar) { bar.firstChild.style.width = Math.min(100, left / total / 10) + '%'; bar.classList.toggle('low', left < 8000); }
  const sec = Math.ceil(left / 1000), uid = me();
  if (game.status === 'playing' && game.turn === uid && sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; play('tick'); }

  if (solo && game.status === 'playing' && game.turn !== 'me' && now() >= solo.wait + 500) return botMove();

  if (game.status === 'placing') {
    if (left === 0 && game.players[uid].alive && !game.players[uid].ready) {
      if (!board || board.items.length < E.PIECES.length) board = E.randomBoard();
      ready();
    } else if (!solo && now() > game.deadline + GRACE) {
      change(v => { if (v.status === 'placing') v.order.filter(u => v.players[u].alive && !v.players[u].ready).forEach(u => removePlayer(v, u)); });
    }
    return;
  }
  const p = game.pending;
  if (p) {                                   // raqib telefoni javob bermayapti
    if (!solo && p.to !== uid && now() - p.at > GRACE)
      change(v => { if (v.pending && v.pending.id === p.id) removePlayer(v, p.to); });
    return;
  }
  const late = game.turn === uid ? 0 : 4000;
  if (now() > game.deadline + late) {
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
if (online) {
  firebase.initializeApp(cfg);
  auth = firebase.auth(); db = firebase.database();      // sessiya qurilmada saqlanib qoladi
  db.ref('.info/serverTimeOffset').on('value', s => offset = s.val() || 0);
  auth.onAuthStateChanged(async u => {
    if (u && !u.displayName) return;                      // ro'yxatdan o'tish tugashini kutamiz
    user = u;
    if (screen !== 'menu') return;
    const last = store.get('room');
    if (u && last) {
      const s = await db.ref('rooms/' + last).once('value');
      if (s.exists() && s.val().players && s.val().players[u.uid] && s.val().status !== 'over') return enter(last);
    }
    menu();
  });
}
menu();
})();
