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
    return ['',
      `<path d="M20 78Q12 24 50 22Q88 24 80 78Q68 70 68 55H32Q32 70 20 78Z" fill="#8a4b2a" ${L}/>${head}<path d="M25 46Q45 46 60 32Q65 44 76 46Q74 24 50 24Q27 24 25 46Z" fill="#8a4b2a" ${L}/>${dot(39)}${dot(61)}${blush}${smile}<path d="M66 28l16-9v18ZM66 28l-14-9v17Z" fill="#e2574c" ${L}/>`,
      `${head}<path d="M24 58Q28 92 50 92Q72 92 76 58Q64 68 50 63Q36 68 24 58Z" fill="#fff" ${L}/><path d="M50 66q-9-7-17 2q10 6 17-2q7 8 17 2q-8-9-17-2Z" fill="#dfe6ee" ${L}/>${dot(40)}${dot(60)}<path d="M33 47l12 2M67 47l-12 2" ${L}/>${cap('#fff')}`,
      `${head}<path d="M23 47Q24 20 50 21Q76 20 77 47Q50 34 23 47Z" fill="#c9302c" ${L}/><path d="M24 44L72 59" ${L}/><ellipse cx="61" cy="55" rx="9" ry="8" fill="#222"/>${dot(39)}<path d="M37 67q13 14 26 0Z" fill="#fff" ${L}/><circle cx="24" cy="65" r="6" fill="none" stroke="#ffd23f" stroke-width="3"/><g fill="#fff"><circle cx="40" cy="31" r="3"/><circle cx="58" cy="29" r="3"/></g>`,
      `<g fill="none" stroke="#b05cc4" stroke-width="10" stroke-linecap="round"><path d="M32 62Q30 82 17 74M43 66Q45 88 31 88M57 66Q55 88 69 88M68 62Q70 82 83 74"/></g><path d="M22 52Q20 16 50 16Q80 16 78 52Q76 72 50 72Q24 72 22 52Z" fill="#c873da" ${L}/>${eye(39, 46, 9)}${eye(61, 46, 9)}${blush}<path d="M43 61q7 6 14 0" fill="none" ${L}/><g fill="#e6b0f0"><circle cx="37" cy="27" r="5"/><circle cx="50" cy="23" r="3"/></g>`,
      `<path d="M46 26Q58 4 70 8Q64 18 68 32Z" fill="#6f8294" ${L}/><path d="M18 62Q18 24 50 24Q82 24 82 62Q70 90 50 90Q30 90 18 62Z" fill="#8499ad" ${L}/><path d="M24 62Q50 52 76 62Q68 86 50 86Q32 86 24 62Z" fill="#fff" ${L}/>${eye(34, 46)}${eye(66, 46)}<path d="M26 36l15 5M74 36l-15 5" ${L}/><path d="M31 65Q50 72 69 65Q62 80 50 80Q38 80 31 65Z" fill="#7a1f2b" ${L}/><path d="M35 67l4 6 4-5 4 6 4-6 4 6 4-6 4 5 3-6" fill="#fff" ${L}/>`,
      `<path d="M50 30Q46 14 32 14M50 30Q54 14 68 14M50 30V11" fill="none" stroke="#e8f7ff" stroke-width="5" stroke-linecap="round"/><path d="M14 58Q16 30 50 30Q84 30 86 58Q80 88 50 88Q20 88 14 58Z" fill="#3b78c4" ${L}/><path d="M17 66Q50 76 83 66Q74 87 50 87Q26 87 17 66Z" fill="#d9ecff" ${L}/><path d="M30 76q20 7 40 0" fill="none" ${L}/>${eye(31, 55)}${eye(69, 55)}<path d="M40 64q10 8 20 0" fill="none" ${L}/>`
    ];
  }
  /* ramkalar: 1 arqon, 2 qutqaruv halqasi, 3 oltin */
  function frameArt(k) {
    const ring = (color, width, extra = '', r = 43) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
    const star = (x, y, size) => `<path transform="translate(${x} ${y}) scale(${size})" d="M0-10L3-3H10L4 2L6 9L0 5L-6 9L-4 2L-10-3H-3Z" fill="#fff6b0" stroke="#8a5a00" stroke-width="1.8" stroke-linejoin="round"/>`;
    if (k === 1) return ring('#5a3415', 14) + ring('#d9a05b', 10) + ring('#7a4a20', 10, 'stroke-dasharray="3 6"') +
      `<circle cx="50" cy="89" r="11" fill="#16306e" stroke="#fff" stroke-width="2"/><path d="M50 83v12M45 86h10M43 91q7 8 14 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
    if (k === 2) return ring('#16306e', 16, '', 42) + ring('#fff', 12, '', 42) + ring('#e0312c', 12, 'stroke-dasharray="33 33" transform="rotate(20 50 50)"', 42) + ring('#e9d3a0', 2.5, 'stroke-dasharray="9 4"', 49);
    if (k === 3) return Array.from({ length: 16 }, (_, i) => `<path d="M45 9L50 0L55 9Z" fill="#ffd23f" stroke="#8a5a00" stroke-width="1.5" transform="rotate(${i * 22.5} 50 50)"/>`).join('') +
      ring('#8a5a00', 12, '', 41) + ring('#ffc21c', 9, '', 41) + ring('#fff3a8', 2, '', 41) +
      `<circle cx="9" cy="50" r="6" fill="#e0312c" stroke="#fff3a8" stroke-width="2"/><circle cx="91" cy="50" r="6" fill="#2d8cff" stroke="#fff3a8" stroke-width="2"/>` +
      star(50, 89, 1.3) + star(29, 85, .8) + star(71, 85, .8);
    return '';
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
      return svg('0 0 100 100', `<circle cx="50" cy="50" r="48" fill="${col}"/><circle cx="50" cy="60" r="31" fill="#ffe0bd"/>${CHARS[a.beast || 0] || face + hat}${frameArt(a.frame || 0)}`, 'ava').replace('preserveAspectRatio="none"', '');
    }
  };
})();
