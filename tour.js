/* Mini-turnir: play-off (4–8 kishi) va aylana liga (3–8 kishi) */
(function (g) {
  const match = (a, b) => (a && b ? { a, b } : { a: a || b, w: a || b });   // raqibsiz o'yinchi o'tadi
  function start(v) {
    const p = v.order.slice(), rounds = [];
    if (v.fmt === 'cup') {
      const seeds = p.length > 4 ? [[0, 7], [3, 4], [1, 6], [2, 5]] : [[0, 3], [1, 2]];
      rounds.push(seeds.map(([a, b]) => match(p[a], p[b])));
    } else {
      if (p.length % 2) p.push(null);
      for (let r = 0; r < p.length - 1; r++) {
        rounds.push(Array.from({ length: p.length / 2 }, (_, i) => [p[i], p[p.length - 1 - i]]).filter(([a, b]) => a && b).map(([a, b]) => ({ a, b })));
        p.splice(1, 0, p.pop());
      }
    }
    v.tour = { rounds }; v.status = 'tour';
  }
  const current = t => t.rounds.findIndex(r => r.some(m => !m.w));   // -1: turnir tugadi
  const loser = m => (m.w === m.a ? m.b : m.a);
  function report(v, r, i, w, d) {
    const m = v.tour.rounds[r] && v.tour.rounds[r][i];
    if (!m || m.w) return;
    m.w = w; m.d = d;
    const last = v.tour.rounds[v.tour.rounds.length - 1];
    if (v.fmt !== 'cup' || current(v.tour) !== -1) return;
    const bronze = v.tour.rounds.length > 1 && last.length === 2 && last[0].bronzeRound;
    if (bronze) return;
    if (last.length === 4) v.tour.rounds.push([match(last[0].w, last[1].w), match(last[2].w, last[3].w)]);
    else v.tour.rounds.push([{ ...match(last[0].w, last[1].w), bronzeRound: true }, match(loser(last[0]), loser(last[1]))]);
  }
  function standings(v) {
    const t = v.tour, stat = Object.fromEntries(v.order.map(u => [u, { u, pts: 0, diff: 0 }]));
    for (const m of t.rounds.flat()) if (m.w && m.b) {
      stat[m.w].pts += 3; stat[m.w].diff += m.d || 0; stat[loser(m)].diff -= m.d || 0;
    }
    const table = Object.values(stat).sort((x, y) => y.pts - x.pts || y.diff - x.diff);
    if (v.fmt !== 'cup' || current(t) !== -1) return table;
    const [final, third] = t.rounds[t.rounds.length - 1];
    const top = [final.w, loser(final), third.w, loser(third)];
    return top.map(u => stat[u]).concat(table.filter(s => !top.includes(s.u)));
  }
  const api = { start, current, report, standings, PRIZES: [200, 120, 80, 50] };
  if (typeof module !== 'undefined') module.exports = api; else g.TOUR = api;
})(this);
