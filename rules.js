/* TASODIFIY REJIM SHARTLARI. Yangi shart qo'shish uchun RULEBOOK ga bitta qator yozing.
 only: faqat shu qurollar · ban: taqiqlanadi · shots: har yurishda urinishlar soni
 extra: birinchi xato kechiriladi · again: false = tegsa ham qo'shimcha o'q yo'q
 time: yurish vaqti (s) · set/add: qurol beradi · spy: ochiladigan kataklar · drift: o'q surilishi ehtimoli
 Qurollar: shot, radar, square, line, cross, shield.  Nomlar: [o'zbek, rus, ingliz] */
(function (g) {
const ROCKETS = ['square', 'line', 'cross'];
const RULEBOOK = {
  rockets: { icon: "🚀", name: ["Raketalar jangi", "Ракетный бой", "Rocket battle"], only:ROCKETS,add:{square:1} },
  squareOnly: { icon: "💥", name: ["Kvadrat kuni", "День квадрата", "Square day"], only:['square'],add:{square:2} },
  lineOnly: { icon: "🚀", name: ["Chiziq kuni", "День линии", "Line day"], only:['line'],add:{line:2} },
  crossOnly: { icon: "✳️", name: ["Kesma kuni", "День креста", "Cross day"], only:['cross'],add:{cross:2} },
  squareLine: { icon: "🎆", name: ["Ikki qurol", "Два орудия", "Twin weapons"], only:['square','line'],add:{square:1,line:1} },
  plain: { icon: "🔒", name: ["Qurollar qulflandi", "Оружие заблокировано", "Weapons locked"], only:['shot'] },
  noRadar: { icon: "📵", name: ["Aloqa uzildi", "Связь потеряна", "Signal lost"], ban:['radar'] },
  noShield: { icon: "🔨", name: ["Zirh teshildi", "Броня пробита", "Armour broken"], ban:['shield'] },
  noRockets: { icon: "🧯", name: ["Porox ho'l", "Порох отсырел", "Wet powder"], ban:ROCKETS },
  silent: { icon: "🤫", name: ["Jimjitlik", "Тишина", "Silence"], ban:['radar','shield'] },
  double: { icon: "✌️", name: ["Ikki o'q", "Два выстрела", "Two shots"], shots:2 },
  triple: { icon: "🔱", name: ["Uch o'q", "Три выстрела", "Three shots"], shots:3 },
  quad: { icon: "🍀", name: ["To'rt o'q", "Четыре выстрела", "Four shots"], shots:4 },
  single: { icon: "☝️", name: ["Bitta imkon", "Один шанс", "One chance"], shots:1 },
  mercy: { icon: "🤝", name: ["Ikkinchi imkoniyat", "Второй шанс", "Second chance"], extra:true },
  strict: { icon: "⚖️", name: ["Qattiq intizom", "Строгая дисциплина", "Strict order"], again:false },
  blitz: { icon: "⚡", name: ["Blits", "Блиц", "Blitz"], time:10 },
  fast: { icon: "⏱️", name: ["Shoshiling", "Торопитесь", "Hurry up"], time:15 },
  quick: { icon: "🏃", name: ["Tezkor yurish", "Быстрый ход", "Quick turn"], time:20 },
  calm: { icon: "🍵", name: ["Choy vaqti", "Время чая", "Tea time"], time:45 },
  think: { icon: "🧠", name: ["Bosh qotirish", "Мозговой штурм", "Brainstorm"], time:60 },
  radar: { icon: "📡", name: ["Skaner bo'roni", "Шквал сканеров", "Scanner storm"], set:{radar:5} },
  radar8: { icon: "🛰️", name: ["Sun'iy yo'ldosh", "Спутник", "Satellite"], set:{radar:8} },
  radarGift: { icon: "🔦", name: ["Mayoq", "Маяк", "Lighthouse"], add:{radar:1} },
  gift: { icon: "🎁", name: ["Kvadrat sovg'a", "Квадрат в подарок", "Square gift"], add:{square:1} },
  giftLine: { icon: "🎀", name: ["Chiziq sovg'a", "Линия в подарок", "Line gift"], add:{line:1} },
  giftCross: { icon: "🎉", name: ["Kesma sovg'a", "Крест в подарок", "Cross gift"], add:{cross:1} },
  arsenal: { icon: "🏭", name: ["Qurol ombori", "Арсенал", "Arsenal"], add:{square:1,line:1,cross:1} },
  supply: { icon: "📦", name: ["Ta'minot kemasi", "Корабль снабжения", "Supply ship"], add:{radar:1,shield:1} },
  shields: { icon: "🛡️", name: ["Temir devor", "Железная стена", "Iron wall"], add:{shield:1} },
  shields2: { icon: "🏰", name: ["Qal'a", "Крепость", "Fortress"], add:{shield:2} },
  spy: { icon: "🕵️", name: ["Josuslik", "Шпионаж", "Espionage"], spy:1 },
  spy2: { icon: "🐦", name: ["Kaptar xabari", "Голубиная почта", "Carrier pigeon"], spy:2 },
  spy3: { icon: "📜", name: ["Maxfiy xarita", "Секретная карта", "Secret map"], spy:3 },
  breeze: { icon: "🍃", name: ["Shabada", "Бриз", "Breeze"], drift:0.2 },
  storm: { icon: "🌪️", name: ["Dovul", "Шторм", "Storm"], drift:0.4 },
  hurricane: { icon: "🌀", name: ["To'fon", "Ураган", "Hurricane"], drift:0.7 },
  chaos: { icon: "🎲", name: ["Girdob", "Водоворот", "Whirlpool"], drift:1 },
  stormRun: { icon: "⛈️", name: ["Momaqaldiroq", "Гроза", "Thunderstorm"], drift:0.4,time:15 },
  stormTwo: { icon: "🌊", name: ["Katta to'lqin", "Большая волна", "Big wave"], drift:0.5,shots:2 },
  rush3: { icon: "🔥", name: ["Olovli hujum", "Огненная атака", "Fire assault"], shots:3,time:15 },
  rush2: { icon: "🐆", name: ["Gepard", "Гепард", "Cheetah"], shots:2,time:10 },
  slow1: { icon: "🐢", name: ["Toshbaqa", "Черепаха", "Turtle"], shots:1,time:45 },
  sniper: { icon: "🎯", name: ["Snayper", "Снайпер", "Sniper"], shots:1,only:['shot'],time:15 },
  gunner: { icon: "🔫", name: ["Pulemyot", "Пулемёт", "Machine gun"], shots:4,only:['shot'] },
  scout: { icon: "🔭", name: ["Razvedka", "Разведка", "Recon"], add:{radar:2},only:['shot','radar'] },
  rocketRain: { icon: "☄️", name: ["Meteor yomg'iri", "Метеоритный дождь", "Meteor shower"], only:ROCKETS,add:{line:1,cross:1},time:20 },
  foggy: { icon: "🌫️", name: ["Tuman", "Туман", "Fog"], ban:['radar'],drift:0.3 },
  night: { icon: "🌙", name: ["Tun", "Ночь", "Night"], ban:['radar'],time:20 },
  dawn: { icon: "🌅", name: ["Tong", "Рассвет", "Dawn"], spy:1,add:{radar:1} },
  betray: { icon: "🦜", name: ["Sotqin to'tiqush", "Болтливый попугай", "Talkative parrot"], spy:2,add:{shield:1} },
  duel: { icon: "🤺", name: ["Duel", "Дуэль", "Duel"], only:['shot'],again:false,time:20 },
  pirate: { icon: "🏴‍☠️", name: ["Qaroqchilar", "Пираты", "Pirates"], add:{cross:1},shots:2 },
  admiral: { icon: "⚓", name: ["Admiral buyrug'i", "Приказ адмирала", "Admiral's order"], add:{square:1},time:20 },
  treasure: { icon: "💰", name: ["Xazina sandig'i", "Сундук с сокровищами", "Treasure chest"], add:{radar:2,square:1,cross:1} },
  lucky: { icon: "🌈", name: ["Kamalak", "Радуга", "Rainbow"], extra:true,add:{radar:1} },
  peace: { icon: "🕊️", name: ["Sulh kuni", "День перемирия", "Truce day"], only:['shot'],shots:1 },
  express: { icon: "🚄", name: ["Ekspress", "Экспресс", "Express"], time:10,add:{line:1} },
  kraken: { icon: "🐙", name: ["Kraken", "Кракен", "Kraken"], drift:0.6,add:{cross:1} },
};

/* Tavsif shart xususiyatlaridan avtomatik yoziladi */
const W = {
  shot: ["o'q", 'выстрел', 'shot'], radar: ['skaner', 'сканер', 'scanner'], square: ['kvadrat', 'квадрат', 'square'],
  line: ['chiziq', 'линия', 'line'], cross: ['kesma', 'крест', 'cross'], shield: ['qalqon', 'щит', 'shield']
};
function describe(key, lang) {
  const r = RULEBOOK[key], out = [], words = a => a.map(k => W[k][lang]).join(', ');
  const t = (uz, ru, en) => out.push([uz, ru, en][lang]);
  const gifts = o => Object.entries(o).map(([k, n]) => `${W[k][lang]} ×${n}`).join(', ');
  if (r.only) t(`Faqat: ${words(r.only)}. Imkoni yo'qning navbati o'tadi.`, `Только: ${words(r.only)}. Кому нечем — пропускает ход.`, `Only: ${words(r.only)}. No ammo means a skipped turn.`);
  if (r.ban) t(`Taqiqlandi: ${words(r.ban)}.`, `Запрещено: ${words(r.ban)}.`, `Banned: ${words(r.ban)}.`);
  if (r.shots) t(`Har yurishda ${r.shots} ta urinish, tegsa ham, tegmasa ham.`, `Попыток за ход: ${r.shots}, с попаданием или без.`, `Attempts per turn: ${r.shots}, hit or miss.`);
  if (r.extra) t('Birinchi xato kechiriladi.', 'Первый промах прощается.', 'The first miss is forgiven.');
  if (r.again === false) t("Tegsangiz ham navbat o'tadi.", 'Даже после попадания ход переходит.', 'A hit gives no extra shot.');
  if (r.time) t(`Yurishga ${r.time} soniya.`, `На ход ${r.time} секунд.`, `${r.time} seconds per turn.`);
  if (r.set) t(`Hammada: ${gifts(r.set)}.`, `У всех: ${gifts(r.set)}.`, `Everyone has: ${gifts(r.set)}.`);
  if (r.add) t(`Hammaga qo'shildi: ${gifts(r.add)}.`, `Всем добавлено: ${gifts(r.add)}.`, `Everyone gets: ${gifts(r.add)}.`);
  if (r.spy) t(`Har flotning ${r.spy} ta katagi ochildi (yashil).`, `Раскрыто клеток каждого флота: ${r.spy} (зелёным).`, `Cells revealed in every fleet: ${r.spy} (green).`);
  if (r.drift) t(`Oddiy o'q ${Math.round(r.drift * 100)}% ehtimol bilan qo'shni katakka suriladi.`, `Выстрел с шансом ${Math.round(r.drift * 100)}% сносит на соседнюю клетку.`, `A shot drifts to a neighbour with ${Math.round(r.drift * 100)}% chance.`);
  return out.join(' ');
}
const api = { RULEBOOK, describe };
if (typeof module !== 'undefined') module.exports = api; else g.RULES = api;
})(this);
