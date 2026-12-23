/* Kema, samolyot, mina va avatar chizmalari */
(() => {
  const svg = (box, body, cls) => `<svg class="${cls || ''}" viewBox="${box}" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
  const S = 'stroke="#16306e" stroke-width="5" stroke-linejoin="round"';
  const SKINS = [['#8ea6c9', '#c9d6ea'], ['#6f9a6a', '#bcd6ab'], ['#b5524c', '#efc0b4'], ['#d9a520', '#ffe89a'], ['#454b5e', '#8b93a8']];
  function ship(n, look) {
    const w = n * 100, [hull, deck] = SKINS[look.skin || 0];
    let d = look.form ? (look.form === 1
      ? `<path d="M4 50 L72 12 H${w - 8} V88 H72Z" fill="${hull}" ${S}/><path d="M36 50 L74 30 H${w - 24} V70 H74Z" fill="${deck}"/>`
      : `<rect x="5" y="17" width="${w - 10}" height="66" rx="33" fill="${hull}" ${S}/><rect x="24" y="33" width="${w - 48}" height="34" rx="17" fill="${deck}"/>`)
      : `<path d="M6 50 Q30 14 70 14 H${w - 22} Q${w - 6} 18 ${w - 6} 50 Q${w - 6} 82 ${w - 22} 86 H70 Q30 86 6 50Z" fill="${hull}" ${S}/>` +
            `<path d="M34 50 Q48 30 72 30 H${w - 24} V70 H72 Q48 70 34 50Z" fill="${deck}" stroke="#16306e" stroke-width="3"/>`;
    if (n === 1) d += `<circle cx="56" cy="50" r="15" fill="#c9302c" ${S}/>`;
    else {
      const c = w / 2, line = 'stroke="#16306e" stroke-width="3"';
      d += `<path d="M38 39H${w - 22}M38 61H${w - 22}" stroke="${hull}" stroke-width="3"/>`;
      for (let x = 66; x < w - 20; x += 24) d += `<circle cx="${x}" cy="21" r="2" fill="#16306e"/><circle cx="${x}" cy="79" r="2" fill="#16306e"/>`;
      d += `<path d="M${c - 46} 39L${c - 32} 23H${c + 32}L${c + 46} 39V61L${c + 32} 77H${c - 32}L${c - 46} 61Z" fill="${hull}" ${line}/>`;
      for (const y of [28, 72]) d += `<ellipse cx="${c}" cy="${y}" rx="13" ry="4.5" fill="#fff" ${line}/><path d="M${c - 6} ${y - 4}v8M${c + 6} ${y - 4}v8" ${line}/>`;
      const m = w / 2, box = `<rect x="${m - 28}" y="33" width="56" height="34" rx="8" fill="#fff" ${S}/>`;
      d += [
        box + `<circle cx="${m}" cy="50" r="10" fill="#c9302c"/>`,
        `<circle cx="${m}" cy="50" r="24" fill="#fff" ${S}/><circle cx="${m}" cy="50" r="13" fill="none" stroke="#2e9e5b" stroke-width="5"/><circle cx="${m}" cy="50" r="4" fill="#2e9e5b"/>`,
        box + `<path d="M${m - 5} 37h10v8h8v10h-8v8h-10v-8h-8V45h8Z" fill="#c9302c"/>`,
        `<circle cx="${m - 17}" cy="50" r="15" fill="#c9302c" ${S}/><circle cx="${m + 17}" cy="50" r="15" fill="#c9302c" ${S}/><circle cx="${m - 17}" cy="50" r="6" fill="#222"/><circle cx="${m + 17}" cy="50" r="6" fill="#222"/>`,
        `<path d="M${m} 24L${m + 26} 50L${m} 76L${m - 26} 50Z" fill="#ffd23f" ${S}/><path d="M${m} 38L${m + 12} 50L${m} 62L${m - 12} 50Z" fill="#4aa3df"/>`
      ][look.top || 0];
      const guns = n === 2 ? [w - 48] : n === 3 ? [70, w - 62] : [72, 138, w - 66];
      for (const x of guns) {
        const k = x < w / 2 ? -1 : 1;
        d += `<circle cx="${x}" cy="50" r="21" fill="${deck}" stroke="#16306e" stroke-width="3"/><path d="M${x} 44h${k * 31}M${x} 56h${k * 31}" stroke="#16306e" stroke-width="6" stroke-linecap="round"/><path d="M${x - 13} 41L${x - 6} 35H${x + 6}L${x + 13} 41V59L${x + 6} 65H${x - 6}L${x - 13} 59Z" fill="${hull}" stroke="#16306e" stroke-width="4"/><circle cx="${x}" cy="50" r="4" fill="#16306e"/>`;
      }
    }
    const x = w - 34;
    if (look.deco === 1) d += `<path d="M${x} 72V16l28 13-28 13" fill="#ffd23f" ${S}/>`;
    if (look.deco === 2) d += `<path d="M${x - 8} 20v60M${x + 8} 20v60" stroke="#fff" stroke-width="7"/>`;
    if (look.deco === 3) d += `<path d="M${x} 29l6 14 15 1-12 10 4 16-13-9-13 9 4-16-12-10 15-1Z" fill="#ffd23f" stroke="#16306e" stroke-width="3"/>`;
    return d;
  }
  /* avatar qahramonlari: 1 dengizchi qiz, 2 kapitan, 3 qaroqchi, 4 sakkizoyoq, 5 akula, 6 kit */
  function characters() {
    const L = 'stroke="#16306e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
    const head = `<circle cx="50" cy="55" r="27" fill="#ffd9b3" ${L}/>`;
    const eye = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${L}/><circle cx="${x + 1}" cy="${y + 1}" r="${r / 2}" fill="#16306e"/><circle cx="${x + 2}" cy="${y - 1}" r="1.4" fill="#fff"/>`;
    const dot = x => `<circle cx="${x}" cy="54" r="4" fill="#16306e"/><circle cx="${x + 1}" cy="53" r="1.3" fill="#fff"/>`;
    const blush = `<g fill="#f28b82" opacity=".6"><circle cx="31" cy="64" r="5"/><circle cx="69" cy="64" r="5"/></g>`;
    const smile = `<path d="M40 67q10 9 20 0" fill="none" ${L}/>`;
    const cap = c => `<path d="M24 36Q50 0 76 36Z" fill="${c}" ${L}/><path d="M23 35h54v9H23Z" fill="#16306e" ${L}/><circle cx="50" cy="27" r="6" fill="#ffd23f" ${L}/>`;
    const body = c => `<path d="M17 85Q22 68 50 68Q78 68 83 85Q68 97 50 97Q32 97 17 85Z" fill="${c}" ${L}/>`;
    const face = `<circle cx="28" cy="52" r="5" fill="#ffd9b3" ${L}/><circle cx="72" cy="52" r="5" fill="#ffd9b3" ${L}/><circle cx="50" cy="50" r="22" fill="#ffd9b3" ${L}/>${[41, 59].map(x => `<circle cx="${x}" cy="49" r="3.2" fill="#16306e"/>`).join('')}`;
    const peak = gold => `<path d="M27 33Q22 15 50 13Q78 15 73 33Z" fill="#fff" ${L}/><path d="M28 31H72V38H28Z" fill="#16306e" ${L}/><path d="M29 38Q50 46 71 38Q50 41 29 38Z" fill="#111" ${L}/><circle cx="50" cy="25" r="${gold ? 7 : 5}" fill="#ffd23f" ${L}/>${gold ? '<path d="M32 33q18 5 36 0" fill="none" stroke="#ffd23f" stroke-width="3"/>' : ''}`;
    const boards = [22, 64].map(x => `<rect x="${x}" y="73" width="14" height="8" rx="3" fill="#ffd23f" ${L}/>`).join('');
    const medals = [['#e0312c', 56], ['#2e9e5b', 65]].map(([c, x]) => `<path d="M${x - 3} 80h6v6h-6Z" fill="${c}"/><circle cx="${x}" cy="89" r="3.5" fill="#ffd23f" stroke="#7a5200"/>`).join('');
    const tie = `<path d="M40 70L50 82L60 70L50 73Z" fill="#fff" ${L}/><path d="M50 74l-3 5 3 13 3-13Z" fill="#16306e"/>`;
    return ['',
      /* matros */
      `${body('#fff')}<path d="M22 81H78M20 88H80" stroke="#2f6cab" stroke-width="4"/>${face}<path d="M30 40Q40 27 66 33L72 42Q50 36 30 40Z" fill="#8a4b2a"/><path d="M38 61q12 11 24 0Z" fill="#fff" ${L}/><path d="M28 34Q30 19 50 19Q70 19 72 34Z" fill="#fff" ${L}/><path d="M27 33H73V38H27Z" fill="#16306e"/><path d="M71 36q12 6 9 20M72 36q4 12 0 18" fill="none" stroke="#16306e" stroke-width="3"/>`,
      /* leytenant */
      `${body('#eef4fb')}${tie}${boards}${face}<path d="M35 43h11M54 43h11" ${L}/><path d="M41 62q9 7 18 0" fill="none" ${L}/>${peak(false)}`,
      /* kapitan */
      `${body('#1f3f7a')}${tie}${boards}${face}<path d="M34 42l12 3M66 42l-12 3" ${L}/><path d="M50 58q-10-6-19 4q11 5 19-2q8 7 19 2q-9-10-19-4Z" fill="#5a3415" ${L}/>${peak(false)}<g fill="#333" ${L}><rect x="33" y="78" width="14" height="14" rx="5"/><rect x="53" y="78" width="14" height="14" rx="5"/><path d="M47 82h6v5h-6Z"/></g>`,
      /* vitse-admiral */
      `${body('#16306e')}${boards}${medals}${face}<path d="M28 54Q30 82 50 82Q70 82 72 54Q62 64 50 60Q38 64 28 54Z" fill="#fff" ${L}/><path d="M50 62q-8-5-15 2q9 5 15-1q6 6 15 1q-7-7-15-2Z" fill="#dfe6ee" ${L}/><path d="M34 43q6-4 12 0M54 43q6-4 12 0" fill="none" stroke="#c9d1da" stroke-width="4"/>${peak(true)}`,
      /* admiral */
      `${body('#fff')}<path d="M28 74L68 96H56L20 80Z" fill="#c9302c" ${L}/>${boards}${medals}<path d="M43 69L50 76L57 69" fill="none" stroke="#ffd23f" stroke-width="4"/>${face}<path d="M28 50Q26 34 36 34L34 48ZM72 50Q74 34 64 34L66 48Z" fill="#c9d1da" ${L}/><path d="M35 44l11 1M65 44l-11 1M42 63q8 4 16 0M38 56l4 4M62 56l-4 4" fill="none" ${L}/>${peak(true)}<path d="M32 22q4 8 12 9M68 22q-4 8-12 9" fill="none" stroke="#e9b52c" stroke-width="3"/>`,
      `<g fill="none" stroke="#b05cc4" stroke-width="10" stroke-linecap="round"><path d="M32 62Q30 82 17 74M43 66Q45 88 31 88M57 66Q55 88 69 88M68 62Q70 82 83 74"/></g><path d="M22 52Q20 16 50 16Q80 16 78 52Q76 72 50 72Q24 72 22 52Z" fill="#c873da" ${L}/>${eye(39, 46, 9)}${eye(61, 46, 9)}${blush}<path d="M43 61q7 6 14 0" fill="none" ${L}/><g fill="#e6b0f0"><circle cx="37" cy="27" r="5"/><circle cx="50" cy="23" r="3"/></g>`,
      `<path d="M46 26Q58 4 70 8Q64 18 68 32Z" fill="#6f8294" ${L}/><path d="M18 62Q18 24 50 24Q82 24 82 62Q70 90 50 90Q30 90 18 62Z" fill="#8499ad" ${L}/><path d="M24 62Q50 52 76 62Q68 86 50 86Q32 86 24 62Z" fill="#fff" ${L}/>${eye(34, 46)}${eye(66, 46)}<path d="M26 36l15 5M74 36l-15 5" ${L}/><path d="M31 65Q50 72 69 65Q62 80 50 80Q38 80 31 65Z" fill="#7a1f2b" ${L}/><path d="M35 67l4 6 4-5 4 6 4-6 4 6 4-6 4 5 3-6" fill="#fff" ${L}/>`,
      `<path d="M50 30Q46 14 32 14M50 30Q54 14 68 14M50 30V11" fill="none" stroke="#e8f7ff" stroke-width="5" stroke-linecap="round"/><path d="M14 58Q16 30 50 30Q84 30 86 58Q80 88 50 88Q20 88 14 58Z" fill="#3b78c4" ${L}/><path d="M17 66Q50 76 83 66Q74 87 50 87Q26 87 17 66Z" fill="#d9ecff" ${L}/><path d="M30 76q20 7 40 0" fill="none" ${L}/>${eye(31, 55)}${eye(69, 55)}<path d="M40 64q10 8 20 0" fill="none" ${L}/>`
    ];
  }
  /* ramkalar: 0 bronza arqon, 1 kumush, 2 oltin shturval, 3 platina chambar, 4 afsonaviy */
  function frameArt(k) {
    const L = (c = '#16306e', w = 2) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
    const ring = (c, w, extra = '') => `<circle cx="50" cy="50" r="53" fill="none" stroke="${c}" stroke-width="${w}" ${extra}/>`;
    const band = (dark, light) => ring(dark, 15) + ring(light, 10);
    const around = (angles, body) => angles.map(d => `<g transform="rotate(${d} 50 50)">${body}</g>`).join('');
    const star = (x, y, s, c = '#ffd23f') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10L3-3H10L4 2L6 9L0 5L-6 9L-4 2L-10-3H-3Z" fill="${c}" ${L('#7a5200', 1.5)}/>`;
    const anchor = (x, y, c) => `<path transform="translate(${x} ${y})" d="M0-8V9M-5-4H5M-9 3Q-7 10 0 9Q7 10 9 3" fill="none" ${L(c, 3)}/><circle cx="${x}" cy="${y - 10}" r="2.5" fill="none" ${L(c, 2)}/>`;
    const eight = [0, 45, 90, 135, 180, 225, 270, 315];
    if (k === 0) return band('#1f4f8f', '#7fb2e5') + ring('#2f6cab', 10, 'stroke-dasharray="4 7"') +
      `<circle cx="50" cy="107" r="13" fill="#c57b45" ${L('#6b3a17', 3)}/>` + anchor(50, 108, '#6b3a17');
    if (k === 1) return around([0, 90, 180, 270], `<path d="M43-4L50-19L57-4Z" fill="#dfe6ee" ${L('#4a5868')}/>`) + band('#4a5868', '#cfd8e3') +
      around(eight, `<circle cx="50" cy="-3" r="2.5" fill="#6d7c8e"/>`) + star(50, -8, 1, '#eef3f8') +
      `<path d="M36 99H64V111L50 119L36 111Z" fill="#cfd8e3" ${L('#4a5868', 2.5)}/><path d="M40 104l10 6 10-6M40 109l10 6 10-6" fill="none" ${L('#4a5868')}/>`;
    if (k === 2) return around(eight, `<path d="M46-2V-11Q42-17 50-19Q58-17 54-11V-2Z" fill="#c98a43" ${L('#5a3415', 2.5)}/>`) + band('#5a3415', '#c98a43') +
      around(eight, `<circle cx="50" cy="-3" r="2.5" fill="#ffd23f"/>`) +
      `<g transform="rotate(-18 66 104)" ${L('#6b4a00')}><rect x="36" y="99" width="24" height="12" rx="2" fill="#c98a43"/><rect x="60" y="101" width="24" height="9" rx="2" fill="#ffd23f"/><rect x="82" y="102" width="10" height="7" fill="#e9b52c"/></g>`;
    const leaves = (fill, line) => [-1, 1].map(side => around([20, 40, 60, 80, 100, 120, 140].map(d => 180 + side * d),
      `<ellipse cx="50" cy="-10" rx="5" ry="12" fill="${fill}" ${L(line, 1.5)} transform="rotate(${side * 40} 50 -10)"/>`)).join('');
    const stars = (y, c) => star(50, y, 1.3, c) + star(32, y - 3, .9, c) + star(68, y - 3, .9, c);
    if (k >= 5) {
      const box = (c, w, extra = '') => `<rect x="-8" y="-8" width="116" height="116" rx="12" fill="none" stroke="${c}" stroke-width="${w}" ${extra}/>`;
      const frame = (d, c) => box(d, 16) + box(c, 11);
      const dot = (x, y, r, c, o = '#16306e') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${L(o)}/>`;
      const path = (d, c, o = '#16306e') => `<path d="${d}" fill="${c}" ${L(o)}/>`;
      const flower = (x, y, r) => [0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${y - r}" rx="${r * .6}" ry="${r}" fill="#ff9ec4" ${L('#a8285f', 1.2)} transform="rotate(${a} ${x} ${y})"/>`).join('') + dot(x, y, r / 2.5, '#ffe36e', '#a8285f');
      return [
        () => frame('#2e6b3a', '#fff') + box('#d6323a', 11, 'stroke-dasharray="9 9"') + path('M-18-4q10-20 22-8q12-14 24-4q14-10 20 6q-30-4-66 6Z', '#fff', '#8ab4d8') +
          path('M-14-2Q0-30 34-10L22 6Q4-6-14-2Z', '#d6323a') + dot(35, -9, 6, '#fff') + dot(100, 110, 12, '#fff') + dot(100, 92, 8, '#fff') + dot(97, 90, 1.5, '#222') + dot(104, 90, 1.5, '#222') + path('M93 84h14l-3-10h-8Z', '#222'),
        () => frame('#3d220d', '#9a6432') + path('M10-2Q50-34 90-2Q50-12 10-2Z', '#1d1d24', '#ffd23f') + anchor(50, -11, '#ffd23f') +
          dot(-6, 104, 12, '#f3ead2') + dot(-10, 102, 3, '#222') + dot(-2, 102, 3, '#222') + path('M86 100h32v18H86Z', '#8a5524') + path('M86 100q16-18 32 0Z', '#c98a43') + dot(102, 100, 4, '#ffd23f'),
        () => leaves('#ffd23f', '#8a5a00') + band('#8a5a00', '#ffc21c') + path('M36-20H64Q64 0 50 2Q36 0 36-20ZM46 2h8v6h-8ZM40 8h20v5H40Z', '#ffd23f', '#8a5a00') +
          path('M20 104L50 114L80 104L88 118L50 126L12 118Z', '#2a62c9') + star(50, 108, 1.4),
        () => frame('#8f1f52', '#f06aa0') + flower(-6, -6, 9) + flower(14, -12, 6) + flower(106, -6, 8) + flower(-10, 62, 7) + flower(-4, 106, 10) + flower(20, 112, 6) +
          path('M78 92q22-7 44 0v7q-22-5-44 0ZM85 101h30v5H85ZM88 99h6v24h-6ZM106 99h6v24h-6Z', '#d6323a'),
        () => frame('#0b2f66', '#d9a520') + path('M-20 34Q-28-20 24-18L10-9L40-12Q34 6 14 4L22 10Q0 14-4 4Q-14 14-6 34Z', '#3b8fe0') + path('M-10-16l-10-6 16-1ZM6-18l0-4 10 4Z', '#e8f7ff') + dot(8, -7, 3, '#ffd23f') +
          path('M-20 104q18-22 34-4q12-20 30 0q18-18 34 2q22-22 40-6q-6 28-30 26H6Q-18 122-20 104Z', '#2d8cff') + path('M0 108q10-10 22 0M56 110q12-10 26 0', 'none', '#e8f7ff'),
        () => frame('#7a5200', '#f2b92c') + dot(50, -6, 15, '#2a62c9') + path('M41-15q10 2 7 8t-10 6M54-19q-3 8 7 9t0 12', 'none', '#7fd08a') +
          `<ellipse cx="50" cy="-6" rx="30" ry="7" fill="none" ${L('#bfe6ff', 2.5)} transform="rotate(-16 50 -6)"/>` + path('M14 108H86L74 122H26ZM34 108v-8h12v-7h10v7h12v8Z', '#2b3446', '#bfe6ff')
      ][k - 5]();
    }
    if (k === 3) return leaves('#7fae4a', '#3d6420') + band('#8a6a12', '#f2cf55') + stars(-6, '#fff2a8') +
      `<path d="M18 102Q50 120 82 102L90 116L76 112Q50 126 24 112L10 116Z" fill="#1f3f7a" ${L('#f2cf55', 2)}/>` + stars(108, '#ffd23f');
    return [[20, -4, -45], [80, -4, 45]].map(([x, y, d]) => `<g transform="rotate(${d} ${x} ${y}) translate(${x} ${y}) scale(1.6)">${anchor(0, 0, '#c98a00')}</g>`).join('') +
      leaves('#ffd23f', '#8a5a00') + band('#8a5a00', '#ffc21c') + ring('#fff3a8', 2) +
      `<path d="M32 2L28-18L41-8L50-20L59-8L72-18L68 2Z" fill="#ffd23f" ${L('#8a5a00', 2.5)}/><circle cx="50" cy="-6" r="4" fill="#2d8cff"/><circle cx="38" cy="-3" r="2.5" fill="#e0312c"/><circle cx="62" cy="-3" r="2.5" fill="#e0312c"/>` +
      stars(108, '#fff2a8') + [[-12, 30], [112, 36], [-8, 92], [110, 88]].map(([x, y]) => star(x, y, .6, '#fff')).join('');
  }
  window.ART = {
    ship(n, vertical, look = {}) {
      return vertical ? svg(`0 0 100 ${n * 100}`, `<g transform="matrix(0 1 1 0 0 0)">${ship(n, look)}</g>`) : svg(`0 0 ${n * 100} 100`, ship(n, look));
    },
    plane: () => svg('0 0 300 300', `<path d="M150 8 Q172 20 172 70 V118 L290 150 V188 L172 176 L166 232 L202 262 V284 L150 270 L98 284 V262 L134 232 L128 176 L10 188 V150 L128 118 V70 Q128 20 150 8Z" fill="#aebfdc" ${S}/><ellipse cx="150" cy="70" rx="13" ry="24" fill="#4aa3df" ${S}/><circle cx="150" cy="150" r="17" fill="#c9302c" ${S}/><circle cx="60" cy="165" r="9" fill="#fff"/><circle cx="240" cy="165" r="9" fill="#fff"/>`),
    mine: () => svg('0 0 100 100', `<g stroke="#222" stroke-width="7" stroke-linecap="round"><path d="M50 8V92M8 50H92M20 20L80 80M80 20L20 80"/></g><circle cx="50" cy="50" r="27" fill="#3b3b46"/><circle cx="41" cy="41" r="7" fill="#fff" opacity=".7"/>`),
    avatar(a) {
      const CHARS = characters();
      a = a || {};
      const col = ['#4a90d9', '#e2574c', '#3fae74', '#e9a23b', '#8e6bd0', '#2bb3b1'][a.color || 0];
      const face = [
        '<circle cx="38" cy="56" r="5"/><circle cx="62" cy="56" r="5"/><path d="M36 70q14 14 28 0" fill="none" stroke="#222" stroke-width="5"/>',
        '<path d="M31 54h14M55 54h14" stroke="#222" stroke-width="5"/><path d="M38 73h26" stroke="#222" stroke-width="5"/>',
        '<circle cx="38" cy="56" r="5"/><path d="M54 56h16" stroke="#222" stroke-width="5"/><path d="M36 70q14 18 28 0z"/>',
        '<rect x="27" y="48" width="20" height="14" rx="5"/><rect x="53" y="48" width="20" height="14" rx="5"/><path d="M45 53h10" stroke="#222" stroke-width="4"/><path d="M38 72q12 8 24 0" fill="none" stroke="#222" stroke-width="5"/>'
      ][a.face || 0];
      const hat = [
        '',
        '<path d="M22 34q28-30 56 0z" fill="#fff" stroke="#16306e" stroke-width="4"/><rect x="22" y="32" width="56" height="9" fill="#16306e"/><circle cx="50" cy="25" r="5" fill="#e9a23b"/>',
        '<path d="M10 36q40-44 80 0q-40-12-80 0z" fill="#222"/><circle cx="50" cy="22" r="6" fill="#fff"/>',
        '<path d="M28 36l-2-24 14 10 10-16 10 16 14-10-2 24z" fill="#ffd23f" stroke="#8a6a00" stroke-width="3"/>'
      ][a.hat == null ? 1 : a.hat];
      return svg('-22 -22 144 148', `<circle cx="50" cy="50" r="48" fill="${col}"/><circle cx="50" cy="60" r="31" fill="#ffe0bd"/>${CHARS[a.beast || 0] || face + hat}${frameArt(a.frame || 0)}`, 'ava').replace('preserveAspectRatio="none"', '');
    }
  };
})();
