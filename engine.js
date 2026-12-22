/* O'yin qoidalari (brauzer va node uchun umumiy) */
(function (g) {
  const N = 10, LETTERS = 'ABCDEFGHIJ';
  const PIECES = [
    { t: 'ship', n: 4 }, { t: 'ship', n: 3 }, { t: 'ship', n: 3 },
    { t: 'ship', n: 2 }, { t: 'ship', n: 2 }, { t: 'ship', n: 2 },
    { t: 'ship', n: 1 }, { t: 'ship', n: 1 }, { t: 'ship', n: 1 }, { t: 'ship', n: 1 },
    { t: 'plane', n: 5 }, { t: 'mine', n: 1 }, { t: 'mine', n: 1 }
  ];
  const rc = i => [Math.floor(i / N), i % N];
  const id = (r, c) => r * N + c;
  const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
  const name = i => LETTERS[i % N] + (Math.floor(i / N) + 1);

  /* Bo'lak egallaydigan kataklar; maydondan chiqsa null. Samolyot "+" shaklida, markazi cells[0]. */
  function shape(piece, start, vertical) {
    const [r, c] = rc(start);
    const offs = piece.t === 'plane'
      ? [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]
      : Array.from({ length: piece.n }, (_, k) => vertical ? [k, 0] : [0, k]);
    const out = [];
    for (const [a, b] of offs) {
      if (!inside(r + a, c + b)) return null;
      out.push(id(r + a, c + b));
    }
    return out;
  }
  function around(i) {
    const [r, c] = rc(i), out = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
      if (inside(r + a, c + b)) out.push(id(r + a, c + b));
    return out;
  }
  /* Bo'laklar bir-biriga (burchagi bilan ham) tegmasligi kerak */
  function fits(items, cells) {
    const busy = new Set(items.flatMap(s => s.cells));
    return !!cells && cells.every(i => around(i).every(j => !busy.has(j)));
  }
  function randomBoard(rnd = Math.random) {
    const order = [10, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12];
    for (;;) {
      const items = [];
      for (const k of order) {
        const p = PIECES[k];
        for (let n = 0; n < 300; n++) {
          const cells = shape(p, Math.floor(rnd() * 100), rnd() < .5);
          if (fits(items, cells)) { items.push({ t: p.t, k, cells }); break; }
        }
      }
      if (items.length === PIECES.length) return { items, hits: {}, shield: false };
    }
  }
  const sunk = (board, s) => s.cells.every(i => board.hits[i]);
  const dead = board => board.items.filter(s => s.t !== 'mine').every(s => sunk(board, s));

  function area(cell, size) {
    const [r, c] = rc(cell), out = [];
    if (size === 2) {
      const r0 = Math.min(r, N - 2), c0 = Math.min(c, N - 2);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) out.push(id(r0 + a, c0 + b));
      return out;
    }
    return around(cell);
  }

  /* Zarbani himoyalanuvchi maydonida hisoblash. board o'zgaradi.
     known = shu maydonda ilgari belgilangan kataklar */
  function resolve(board, shot, known) {
    board.hits = board.hits || {};
    const res = { marks: {}, hit: false, boom: false, shielded: false, sunk: [], radar: null };
    if (shot.type === 'radar') {
      res.radar = area(shot.cell, 3).some(i =>
        !board.hits[i] && board.items.some(s => s.t !== 'mine' && s.cells.includes(i)));
      return res;
    }
    const cells = shot.type === 'rocket' ? area(shot.cell, 2) : [shot.cell];
    for (const i of cells) {
      if (known[i] || res.marks[i]) continue;
      const s = board.items.find(x => x.cells.includes(i));
      if (!s) { res.marks[i] = 'miss'; continue; }
      if (s.t === 'mine') { board.hits[i] = 1; res.marks[i] = 'boom'; res.boom = true; continue; }
      if (board.shield) { board.shield = false; res.shielded = true; continue; }
      board.hits[i] = 1; res.hit = true; res.marks[i] = 'hit';
      if (s.t === 'plane' && i === s.cells[0]) s.cells.forEach(j => board.hits[j] = 1);
      if (sunk(board, s)) {
        res.sunk.push(s.t === 'plane' ? 'plane' : s.cells.length);
        s.cells.forEach(j => res.marks[j] = 'sunk');
        s.cells.forEach(j => around(j).forEach(m => {
          if (!known[m] && !res.marks[m]) res.marks[m] = 'miss';
        }));
      }
    }
    res.dead = dead(board);
    return res;
  }

  /* Aylana: har kim o'zidan keyingi tirik o'yinchiga otadi */
  function nextAlive(order, players, uid) {
    const at = order.indexOf(uid);
    for (let k = 1; k <= order.length; k++) {
      const u = order[(at + k) % order.length];
      if (players[u] && players[u].alive) return u;
    }
    return uid;
  }
  /* Navbatni o'tkazish; minaga tushgan o'yinchi bir marta o'tkazib yuboriladi */
  function advance(game, now, seconds) {
    let u = nextAlive(game.order, game.players, game.turn);
    for (let k = 0; k < 8 && game.players[u].skip; k++) {
      game.players[u].skip = false;
      u = nextAlive(game.order, game.players, u);
    }
    game.turn = u; game.deadline = now + seconds * 1000;
  }
  function eliminate(game, uid, now, seconds) {
    const p = game.players[uid];
    if (!p || !p.alive) return;
    const wasTurn = game.turn === uid;
    p.alive = false;
    game.out = (game.out || []).concat(uid);
    const alive = game.order.filter(u => game.players[u] && game.players[u].alive);
    if (alive.length <= 1) { game.status = 'over'; game.winner = alive[0] || uid; game.pending = null; return; }
    if (wasTurn) { game.pending = null; advance(game, now, seconds); }
  }
  /* Natijani o'yin holatiga yozish (onlayn va kompyuter rejimida bir xil) */
  function apply(game, shot, res, now, seconds) {
    const from = game.players[shot.from], to = game.players[shot.to];
    game.marks = game.marks || {};
    game.marks[shot.to] = Object.assign({}, game.marks[shot.to], res.marks);
    game.pending = null;
    game.event = { id: shot.id, from: shot.from, to: shot.to, type: shot.type, cell: shot.cell,
      hit: res.hit, boom: res.boom, shielded: res.shielded, sunk: res.sunk.join(','), radar: res.radar };
    if (shot.type === 'radar') { game.deadline = now + seconds * 1000; return; }
    from.sunk = (from.sunk || 0) + res.sunk.length;
    if (res.boom) from.skip = true;
    if (res.dead) eliminate(game, to === from ? shot.from : shot.to, now, seconds);
    if (game.status === 'over') return;
    if (res.hit && !res.boom) game.deadline = now + seconds * 1000;
    else advance(game, now, seconds);
  }
  function points(game, uid) {
    const all = (game.out || []).concat(game.winner);
    const place = all.length - all.lastIndexOf(uid);
    return ([100, 50, 25, 10][place - 1] || 10) + 5 * ((game.players[uid] || {}).sunk || 0);
  }
  const api = { N, LETTERS, PIECES, name, shape, fits, around, area, randomBoard, resolve, dead, nextAlive, advance, eliminate, apply, points };
  if (typeof module !== 'undefined') module.exports = api; else g.E = api;
})(this);
