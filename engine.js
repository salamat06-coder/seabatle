/* O'yin qoidalari (brauzer va node uchun) */
(function (g) {
  const PIECES = [['ship', 4], ['ship', 3], ['ship', 3], ['ship', 2], ['ship', 2], ['ship', 1], ['ship', 1], ['plane', 5], ['mine', 1], ['ship', 4], ['ship', 2]]
    .map(([t, n]) => ({ t, n }));
  const BOOK = (typeof module !== 'undefined' ? require('./rules.js') : g.RULES).RULEBOOK;
  const KEYS = Object.keys(BOOK);
  const ROCKETS = ['square', 'line', 'cross'];
  let N = 10;
  const setSize = n => { N = n || 10; };
  const LETTERS = 'ABCDEFGHIJKL';
  const rc = i => [Math.floor(i / N), i % N];
  const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
  const list = pts => pts.filter(p => inside(...p)).map(([r, c]) => r * N + c);
  const name = i => LETTERS[i % N] + (Math.floor(i / N) + 1);
  const hash = n => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return (x ^ (x >>> 16)) >>> 0; };

  /* Samolyot "+" shaklida, markazi cells[0] */
  function shape(piece, start, vertical) {
    const [r, c] = rc(start);
    const pts = piece.t === 'plane' ? [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
      : Array.from({ length: piece.n }, (_, k) => vertical ? [r + k, c] : [r, c + k]);
    return pts.every(p => inside(...p)) ? list(pts) : null;
  }
  function around(i) {
    const [r, c] = rc(i), pts = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) pts.push([r + a, c + b]);
    return list(pts);
  }
  function fits(items, cells) {
    const busy = new Set(items.flatMap(s => s.cells));
    return !!cells && cells.every(i => around(i).every(j => !busy.has(j)));
  }
  const FLEETS = { 5: [3, 5], 8: [0, 1, 3, 5, 6, 7, 8], 10: [0, 1, 2, 3, 4, 5, 6, 7, 8], 12: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
  const used = game => FLEETS[game.size || 10].filter(k => !(game.noMine && PIECES[k].t === 'mine') && !(game.noPlane && PIECES[k].t === 'plane'));
  function randomBoard(rnd = Math.random, ks = used({ size: N })) {
    for (;;) {
      const items = [];
      for (const k of [7, 0, 9, 1, 2, 3, 4, 10, 5, 6, 8].filter(k => ks.includes(k))) {
        for (let n = 0; n < 200; n++) {
          const cells = shape(PIECES[k], Math.floor(rnd() * N * N), rnd() < .5);
          if (fits(items, cells)) { items.push({ t: PIECES[k].t, k, cells }); break; }
        }
      }
      if (items.length === ks.length) return { items, hits: {} };
    }
  }
  function area(shot) {
    const [r, c] = rc(shot.cell);
    if (shot.type === 'radar') return around(shot.cell);
    if (shot.type === 'square') { const a = Math.min(r, N - 2), b = Math.min(c, N - 2); return list([[a, b], [a, b + 1], [a + 1, b], [a + 1, b + 1]]); }
    if (shot.type === 'line') {
      const a = shot.v ? Math.min(r, N - 4) : r, b = shot.v ? c : Math.min(c, N - 4);
      return list([0, 1, 2, 3].map(k => shot.v ? [a + k, b] : [a, b + k]));
    }
    if (shot.type === 'cross') return list([[r, c], [r - 1, c - 1], [r - 1, c + 1], [r + 1, c - 1], [r + 1, c + 1]]);
    return [shot.cell];
  }
  const fired = m => m && m !== 'found';
  const dead = b => b.items.filter(s => s.t !== 'mine').every(s => s.cells.every(i => b.hits[i]));

  /* Zarbani nishondagi o'yinchining maydonida hisoblaydi */
  function resolve(board, shot, known) {
    board.hits = board.hits || {};
    const res = { marks: {}, hit: false, boom: false, shielded: false, sunk: [], wrecks: {}, found: 0, dead: false };
    if (shot.type === 'radar') {
      for (const i of area(shot))
        if (!known[i] && board.items.some(s => s.t !== 'mine' && s.cells.includes(i))) { res.marks[i] = 'found'; res.found++; }
      return res;
    }
    let blocked = null;
    for (const i of area(shot)) {
      if (fired(known[i]) || fired(res.marks[i])) continue;
      const s = board.items.find(x => x.cells.includes(i));
      if (!s) { res.marks[i] = 'miss'; continue; }
      if (s.t === 'mine') { board.hits[i] = 1; res.marks[i] = 'boom'; res.boom = true; continue; }
      if (s === blocked) continue;
      if (board.shield === s.k) { board.shield = null; blocked = s; res.shielded = true; continue; }
      board.hits[i] = 1; res.hit = true; res.marks[i] = 'hit';
      if (s.t === 'plane' && i === s.cells[0]) s.cells.forEach(j => board.hits[j] = 1);
      if (s.cells.every(j => board.hits[j])) {
        res.sunk.push(s.k); res.wrecks[s.k] = s.cells.slice();
        s.cells.forEach(j => res.marks[j] = 'sunk');
        s.cells.forEach(j => around(j).forEach(m => { if (!known[m] && !res.marks[m]) res.marks[m] = 'miss'; }));
      }
    }
    res.dead = dead(board);
    return res;
  }

  const enemies = (game, a, b) => a !== b && (!game.teams || game.order.indexOf(a) % 2 !== game.order.indexOf(b) % 2);
  function after(game, uid, ok) {
    const at = game.order.indexOf(uid);
    for (let k = 1; k <= game.order.length; k++) {
      const u = game.order[(at + k) % game.order.length];
      if (game.players[u] && game.players[u].alive && ok(u)) return u;
    }
    return uid;
  }
  /* Aylana: har kim o'zidan keyingi tirik raqibga otadi */
  const target = (game, uid) => after(game, uid, u => enemies(game, uid, u));
  const inventory = () => ({ radar: 2, square: 1, line: 1, cross: 1, shield: 1 });

  function newRule(game) {
    let i = hash((game.seed || 1) * 31 + game.turnNo) % KEYS.length;
    if (game.rule && KEYS[i] === game.rule.key) i = (i + 1) % KEYS.length;
    game.rule = { key: KEYS[i], id: game.turnNo + 1 };
    const r = BOOK[KEYS[i]];
    for (const u of game.order) {
      const p = game.players[u];
      if (!p || !p.alive) continue;
      for (const [k, n] of Object.entries(r.set || {})) p.inv[k] = Math.max(p.inv[k] || 0, n);
      for (const [k, n] of Object.entries(r.add || {})) p.inv[k] = (p.inv[k] || 0) + n;
    }
  }
  const ruleKey = game => game.mode === 'random' && game.rule && BOOK[game.rule.key] ? game.rule.key : null;
  const rule = game => BOOK[ruleKey(game)] || {};
  const turnTime = (game, base = 30) => rule(game).time || base;
  const permits = (game, type) => { const r = rule(game); return !(r.ban || []).includes(type) && (!r.only || type === 'shield' || r.only.includes(type)); };
  /* Shu shartda o'yinchida otadigan narsa bormi */
  const canPlay = (game, uid) => ['shot', ...ROCKETS].some(t => permits(game, t) && (t === 'shot' || game.players[uid].inv[t] > 0));
  function start(game, now, seconds) {
    game.status = 'playing'; game.turnNo = 0; game.shots = 0; game.rule = null;
    game.turn = game.players[game.first] && game.players[game.first].alive ? game.first : game.order.find(u => game.players[u].alive);
    if (game.mode === 'random') newRule(game);
    if (canPlay(game, game.turn)) game.deadline = now + turnTime(game, seconds) * 1000;
    else advance(game, now, seconds);
  }
  function advance(game, now, seconds) {
    for (let k = 0; k < 40; k++) {
      game.turn = after(game, game.turn, () => true);
      game.turnNo = (game.turnNo || 0) + 1; game.shots = 0;
      if (game.mode === 'random' && game.turnNo % 3 === 0) newRule(game);
      const p = game.players[game.turn];
      if (p.skip) { p.skip = false; continue; }
      if (!canPlay(game, game.turn)) continue;
      break;
    }
    game.deadline = now + turnTime(game, seconds) * 1000;
  }
  function eliminate(game, uid, now, seconds) {
    const p = game.players[uid];
    if (!p || !p.alive) return;
    const wasTurn = game.turn === uid;
    p.alive = false;
    game.out = (game.out || []).concat(uid);
    const alive = game.order.filter(u => game.players[u] && game.players[u].alive);
    const done = alive.length <= 1 || (game.teams && alive.every(u => !enemies(game, u, alive[0])));
    if (done) {
      game.status = 'over'; game.pending = null;
      const w = alive[0] || uid;
      game.winners = game.teams ? game.order.filter(u => game.players[u] && !enemies(game, u, w) || u === w) : [w];
      return;
    }
    if (wasTurn && game.status === 'playing') { game.pending = null; advance(game, now, seconds); }
  }
  function spend(game, shot) {
    const p = game.players[shot.from];
    if (shot.type !== 'shot') p.inv[shot.type] = Math.max(0, (p.inv[shot.type] || 0) - 1);
    p.idle = 0;
  }
  function allowed(game, uid, type) {
    return (type === 'shot' || game.players[uid].inv[type] > 0) && permits(game, type);
  }
  function apply(game, shot, res, now, seconds) {
    const from = game.players[shot.from];
    from.ms = (from.ms || 0) + Math.max(0, turnTime(game, seconds) * 1000 - (game.deadline - now));
    if (shot.type !== 'radar') { from.run = res.hit ? (from.run || 0) + 1 : 0; from.long = Math.max(from.long || 0, from.run); }
    if (res.boom) from.mines = (from.mines || 0) + 1;
    game.marks = game.marks || {};
    game.marks[shot.to] = Object.assign({}, game.marks[shot.to], res.marks);
    game.wrecks = game.wrecks || {};
    if (res.sunk.length) game.wrecks[shot.to] = Object.assign({}, game.wrecks[shot.to], res.wrecks);
    game.pending = null;
    let bonus = null;
    if (shot.type !== 'radar') {
      from.streak = res.hit ? (from.streak || 0) + res.sunk.length : 0;
      if (from.streak >= 3) {
        bonus = ROCKETS[hash(shot.cell + 100 * (game.turnNo || 0)) % 3];
        from.inv[bonus] = (from.inv[bonus] || 0) + 1; from.streak -= 3;
      }
    }
    game.event = { id: shot.id, from: shot.from, to: shot.to, type: shot.type, cell: shot.cell, cells: Object.keys(res.marks).join(','),
      hit: res.hit, boom: res.boom, shielded: res.shielded, sunk: res.sunk.join(','), found: res.found, drift: !!shot.drift, bonus };
    if (shot.type === 'radar') { advance(game, now, seconds); return; }
    from.shots = (from.shots || 0) + 1;
    if (res.hit) from.hits = (from.hits || 0) + 1;
    from.sunk = (from.sunk || 0) + res.sunk.length;
    game.shots = (game.shots || 0) + 1;
    if (res.boom) from.skip = true;
    if (res.dead || (game.size === 5 && res.sunk.length)) eliminate(game, shot.to, now, seconds);
    if (game.status === 'over') return;
    const r = rule(game);
    let again = res.hit && !res.boom && r.again !== false;
    if (r.extra && game.shots === 1 && !res.boom) again = true;
    if (r.shots) again = game.shots < r.shots && !res.boom;
    if (shot.type !== 'shot' || !canPlay(game, shot.from) || !from.alive) again = false;
    if (again) game.deadline = now + turnTime(game, seconds) * 1000;
    else advance(game, now, seconds);
  }
  const bigWin = (game, uid) => (game.winners || []).includes(uid) && Object.values((game.wrecks || {})[uid] || {}).filter(Boolean).length <= 1;
  function points(game, uid) {
    const bonus = 5 * ((game.players[uid] || {}).sunk || 0);
    const win = (game.winners || []).includes(uid);
    if (bigWin(game, uid)) return 130 + bonus - (game.teams ? 20 : 0);
    if (game.teams) return (win ? 80 : 20) + bonus;
    if (win) return 100 + bonus;
    const all = (game.out || []), place = all.length - all.lastIndexOf(uid) + 1;
    return ([50, 25, 10][place - 2] || 10) + bonus;
  }
  const api = { setSize, get N() { return N; }, used, bigWin, PIECES, ROCKETS, rule, turnTime, canPlay, LETTERS, name, hash, shape, around, fits, randomBoard, area, fired, resolve, enemies, target,
    inventory, start, advance, eliminate, spend, allowed, apply, points, ruleKey };
  if (typeof module !== 'undefined') module.exports = api; else g.E = api;
})(this);
