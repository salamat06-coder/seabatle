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
  window.ART = {
    ship(n, vertical, look = {}) {
      return vertical ? svg(`0 0 100 ${n * 100}`, `<g transform="matrix(0 1 1 0 0 0)">${ship(n, look)}</g>`) : svg(`0 0 ${n * 100} 100`, ship(n, look));
    },
    plane: () => svg('0 0 300 300', `<path d="M150 8 Q172 20 172 70 V118 L290 150 V188 L172 176 L166 232 L202 262 V284 L150 270 L98 284 V262 L134 232 L128 176 L10 188 V150 L128 118 V70 Q128 20 150 8Z" fill="#aebfdc" ${S}/><ellipse cx="150" cy="70" rx="13" ry="24" fill="#4aa3df" ${S}/><circle cx="150" cy="150" r="17" fill="#c9302c" ${S}/><circle cx="60" cy="165" r="9" fill="#fff"/><circle cx="240" cy="165" r="9" fill="#fff"/>`),
    mine: () => svg('0 0 100 100', `<g stroke="#222" stroke-width="7" stroke-linecap="round"><path d="M50 8V92M8 50H92M20 20L80 80M80 20L20 80"/></g><circle cx="50" cy="50" r="27" fill="#3b3b46"/><circle cx="41" cy="41" r="7" fill="#fff" opacity=".7"/>`),
    avatar(a) {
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
      return svg('0 0 100 100', `<circle cx="50" cy="50" r="48" fill="${col}"/><circle cx="50" cy="60" r="31" fill="#ffe0bd"/>${face}${hat}${a.beast ? `<text x="50" y="82" font-size="64" text-anchor="middle">${['', '🐙', '🦈', '🐋'][a.beast]}</text>` : ''}${a.frame ? `<circle cx="50" cy="50" r="45" fill="none" stroke="${['', '#cd7f32', '#dfe6ee', '#ffd23f'][a.frame]}" stroke-width="9"/>` : ''}`, 'ava').replace('preserveAspectRatio="none"', '');
    }
  };
})();
