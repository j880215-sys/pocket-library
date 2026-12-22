/* 看完書蓋的章。做法像車站紀念章：每個主題一款外框和圖案，單色油墨，中間一條日期。
   k 是油墨色的面、p 是紙色的面、kl 和 pl 是同樣兩色的線，po 是有紙色外框的面（顏色在 app.css 的 .seal） */

const f1 = (n) => +n.toFixed(1);
const at = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return `${f1(r * Math.sin(a))} ${f1(-r * Math.cos(a))}`;
};
const turn = (n) => Array.from({ length: n }, (_, i) => (i * 360) / n);
const loop = (pts) => `M${pts.join('L')}Z`;
const circle = (r, cx = 0, cy = 0) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const line = (d, w, c = 'kl', more = '') => `<path class="${c}" stroke-width="${w}" d="${d}"${more}/>`;
const fill = (d, c = 'k', more = '') => `<path class="${c}" d="${d}"${more}/>`;

/* ---------- 外框 ---------- */
const ROUND = circle(95);
const scallop = (() => {
  const a = turn(20);
  return `M${at(93, 0)}${a.map((_, i) => `A15 15 0 0 1 ${at(93, a[(i + 1) % a.length])}`).join('')}Z`;
})();
const FRAME = {
  A: (w) => line(ROUND, w),
  B: (w) => line(ROUND, w) + line(turn(40).map((d) => `M${at(101, d)}L${at(107, d)}`).join(''), w * 0.55),
  C: (w) => line(scallop, w),
  D: (w) => line('M-70 64A95 95 0 1 1-46 83C-56 94-70 101-88 102-78 92-72 80-70 64Z', w),
  E: (w) => line(loop(turn(6).map((d) => at(105, d))), w),
  F: (w) => line(ROUND, w) + line(circle(104), w * 0.7, 'kl', ' stroke-dasharray="4.2 5"'),
  G: (w) => line(ROUND, w) + line(turn(8).map((d) => `M${at(97, d)}L${at(105, d)}`).join(''), w * 2.3, 'kl', ' stroke-linecap="round"'),
  H: (w) => line(loop(turn(8).map((d) => at(103, d + 22.5))), w),
  I: (w) => line(loop(turn(60).map((d, i) => at(i % 2 ? 94.5 : 107, d))), w * 0.85),
  J: (w) => line('M-78-97H78Q97-97 97-78V78Q97 97 78 97H-78Q-97 97-97 78V-78Q-97-97-78-97Z', w) + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => fill(`M${x * 88} ${y * 88}h${-x * 13}v${-y * 13}h${x * 13}z`)).join(''),
  Z: (w) => line(ROUND, w, 'kl', ' stroke-dasharray="17 7.9"'),
};

/* ---------- 圖案：站在 y=34 的地面上，左右不超過 62 ---------- */
const coin = (size, d, y) =>
  [['投', 0, -d], ['資', 0, d], ['理', d, 0], ['財', -d, 0]].map(([c, x, v]) => `<text class="tx" x="${x}" y="${f1(y + v + size * 0.38)}" font-size="${size}">${c}</text>`).join('');
const HEART = 'M0 30C-46 2-51-20-45-35-37-54-11-54 0-34 11-54 37-54 45-35 51-20 46 2 0 30Z';
const STAR = (x, y, r) => fill(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`, 'k');
const star = (x, y, r) => STAR(x, y, r).replace('"k"', '"p"');

const ART = {
  // 從書裡長出來的芽
  A: () =>
    fill('M-2 34C-12 21-34 14-59 17V31C-36 28-14 30-2 36ZM2 34C12 21 34 14 59 17V31C36 28 14 30 2 36Z') +
    line('M0 28C1 12-3-2 1-20', 6) +
    fill('M-1 5C-7-20-28-31-52-27-51-5-29 12-1 5Z') +
    fill('M1-12C2-40 22-54 44-49 44-25 27-6 1-12Z') +
    line('M-9-2C-20-10-31-17-42-20M9-18C18-29 27-36 36-42', 2.6, 'pl') +
    line('M-21-42V-54M-35-39-42-49M-8-46-4-57M27 4H36M39-7 47-3', 3.4),
  // 靜坐的人和一圈一圈的專注
  B: () =>
    line(`${circle(24, 0, -35)}M-33 0A46 46 0 0 1-41.9-51M33 0A46 46 0 0 0 41.9-51M-51.8 2A62 62 0 0 1-61.5-24M51.8 2A62 62 0 0 0 61.5-24`, 3, 'pl') +
    fill(circle(12, 0, -35), 'p') +
    fill('M-16-19Q0-24 16-19L11 22H-11Z', 'p') +
    line('M-15-15C-22-8-24 4-41 14M15-15C22-8 24 4 41 14', 7.5, 'pl', ' stroke-linecap="round"') +
    fill('M-55 27C-52 16-30 14 0 21 30 14 52 16 55 27 52 36 32 35 0 35-32 35-52 36-55 27Z', 'p') +
    line('M-27 27C-12 31 8 30 20 22', 2.6),
  // 貼上 OK 繃的心
  C: () =>
    fill(HEART) +
    `<g transform="translate(0 -13) rotate(-32)">${fill('M-37-11H37Q47-11 47 0 47 11 37 11H-37Q-47 11-47 0-47-11-37-11Z', 'p')}${line('M-34-7H34Q42-7 42 0 42 7 34 7H-34Q-42 7-42 0-42-7-34-7ZM-13-7V7M13-7V7', 2.6)}${[[-5, -2.6], [5, -2.6], [-5, 2.8], [5, 2.8], [-23, 0], [-31, 0], [23, 0], [31, 0]].map(([x, y]) => fill(circle(1.5, x, y))).join('')}</g>` +
    fill('M-54 6C-49 13-48 17-48 20A6 6 0 0 1-60 20C-60 17-59 13-54 6ZM54 6C59 13 60 17 60 20A6 6 0 0 1 48 20C48 17 49 13 54 6Z') +
    line('M-32 30H-14M14 30H32', 3.4),
  // 一來一往的兩句話
  D: () =>
    `<g transform="translate(-1 4) scale(.88)">${fill('M-44-56H6Q20-56 20-42V-22Q20-8 6-8H-20L-38 8-36-8H-44Q-58-8-58-22V-42Q-58-56-44-56Z')}${[-35, -19, -3].map((x) => fill(circle(4.4, x, -32), 'p')).join('')}${fill('M2-24H46Q63-24 63-8V8Q63 24 46 24H40L43 39 22 24H2Q-15 24-15 8V-8Q-15-24 2-24Z', 'p')}${fill('M4-18H44Q57-18 57-6V6Q57 18 44 18H34L37 32 20 18H4Q-9 18-9 6V-6Q-9-18 4-18Z')}${fill('M24 11C10 3 8-3 10-7 13-12 21-12 24-6 27-12 35-12 38-7 40-3 38 3 24 11Z', 'p')}${line('M-56 20H-24M-46 30H-14', 4)}</g>`,
  // 山、太陽和一條自己走出來的路
  E: () =>
    fill(circle(25, 20, -32)) +
    line('M-10-27H50M-10-19H50M-10-12H50', 3.2, 'pl') +
    fill('M-64 34L-17-46-2-22 6-32 60 34Z', 'po', ' stroke-width="7"') +
    fill('M-62 34L-17-43-4-21 7-34 58 34Z') +
    fill('M-17-43L-30-20-23-24-18-15-12-23-6-17-4-21Z', 'p') +
    fill('M-12 34C-26 27 6 23-2 15-7 10-13 8-12 1-8 7 6 9 9 15 14 25-4 27 8 34Z', 'p') +
    line('M-55-33Q-50-39-46-33-42-39-37-33', 3.2),
  // 四個字的古錢
  F: () =>
    fill(`${circle(50, 0, -15)}${circle(43, 0, -15)}`, 'k', ' fill-rule="evenodd"') +
    line('M-9-24H9V-6H-9Z', 4.4) +
    coin(23, 26.5, -15) +
    line('M-57-31V-21M-62-26H-52M57 13V25M51 19H63M-54 19V25M-57 22H-51M57-27V-21M54-24H60', 3.2),
  // 掌舵
  G: () =>
    line(turn(8).map((d) => { const [x, y] = at(43, d).split(' '); return `M0-15L${x} ${f1(+y - 15)}`; }).join(''), 6.5) +
    line(turn(8).map((d) => { const [x, y] = at(41, d).split(' '); const [u, v] = at(49, d).split(' '); return `M${x} ${f1(+y - 15)}L${u} ${f1(+v - 15)}`; }).join(''), 10.5, 'kl', ' stroke-linecap="round"') +
    line(circle(30, 0, -15), 9.5) +
    line(circle(30, 0, -15), 2, 'pl') +
    fill(circle(13, 0, -15)) +
    fill('M0-24L2.7-18.4 8.8-17.7 4.3-13.6 5.5-7.5 0-10.5-5.5-7.5-4.3-13.6-8.8-17.7-2.7-18.4Z', 'p'),
  // 穿過夜空的火箭
  H: () =>
    `<g transform="translate(5 -18) rotate(38)">${fill('M0-46C15-32 18-10 13 13H-13C-18-10-15-32 0-46Z', 'p')}${fill('M-14-3C-25 4-29 14-28 26L-13 16ZM14-3C25 4 29 14 28 26L13 16Z', 'p')}${fill(circle(7.5, 0, -14))}${line(circle(4, 0, -14), 2.4, 'pl')}${line('M-10 6H10', 2.6)}${fill('M-8 18H8L0 47Z', 'p')}${line('M-15 24-17 36M15 24 17 36', 3.4, 'pl')}</g>` +
    fill('M-66 34C-64 22-52 20-47 25-44 12-26 12-23 23-14 18-4 23-3 34Z', 'p') +
    star(-38, -36, 11) + star(-14, -57, 6) + star(46, 14, 9) + [[-52, -10], [-26, -18], [30, 26], [55, -14], [-44, 6]].map(([x, y]) => fill(circle(2.1, x, y), 'p')).join(''),
  // 大聲公
  I: () =>
    `<g transform="translate(-2 -5) scale(.93)"><g transform="translate(-3 -3) rotate(-12)">${fill('M-16-19L26-44Q34-48 34-39V21Q34 30 26 26L-16 5Z')}${fill('M-21-19V5H-36C-46 5-51-1-51-7S-46-19-36-19Z')}${fill('M-37 10H-20L-14 32Q-13 37-18 37H-26Q-30 37-31 33Z')}${line('M26-31V13', 3.4, 'pl')}${line('M-5-19 14-30', 3.2, 'pl')}${line('M44-23C51-16 51-2 44 5', 5)}</g>${line('M44-43 50-50M53-29 62-33M53 5 62 8', 4.8)}${line('M8 33H46M20 24H52', 3.6)}</g>`,
  // 一體兩面的騎士
  J: () =>
    fill('M0-69A69 69 0 0 0-60 34H0Z') +
    fill('M0-51C-6-51-12-49-17-44-25-36-26-26-32-18-37-12-39-6-36-1-32 4-24 3-20-2-15-8-10-11-3-13-6-5-13 0-20 6-26 12-29 17-29 25H-34V34H0Z', 'p') +
    fill('M0-51L3-64 6-52C11-50 18-45 24-36 35-20 36 6 30 25H34V34H0Z') +
    fill(circle(3, -15, -31)) +
    line('M12-40C21-29 25-14 24 2M7-31C14-22 17-10 16 2', 2.6, 'pl') +
    [[42, -34], [52, -24], [42, -14], [52, -4], [42, 6]].map(([x, y]) => fill(`M${x} ${y}h9v9h-9z`)).join(''),
  // 自己寫進書庫的書
  Z: () =>
    `<g transform="translate(-4 -14) rotate(24)">${fill('M-13-50H13L15-30H-15Z')}${fill('M-16-26H16C20-8 15 8 0 44-15 8-20-8-16-26Z')}${line('M0 40V2', 2.8, 'pl')}${fill(circle(5, 0, -3), 'p')}</g>` +
    line('M-24 31C-8 37 2 24 16 30S40 34 52 26', 4) +
    STAR(-40, -34, 13) + STAR(-50, 2, 7) + STAR(44, 2, 8),
};
// 小格子裡，外框本身就是古錢和船舵，不用再畫一次
const MINI = {
  F: () => line('M-19-19H19V19H-19Z', 9) + coin(47, 53, 0),
  G: () =>
    line(turn(8).map((d) => `M0 0L${at(92, d)}`).join(''), 11) + line(circle(54), 11) + fill(circle(29)) + fill(loop(turn(10).map((d, i) => at(i % 2 ? 9 : 21, d))), 'p'),
};
const FIT = { C: [12, 1.24], D: [9, 1.3], E: [12, 1.22], H: [16, 1.2], I: [10, 1.26], J: [17, 1.17] }; // 小格子裡的位置和大小
const NIGHT = 'BH'; // 這兩款是整片油墨、圖案留白

/* ---------- 日期 ---------- */
const DIGIT = {
  0: 'M5 1C2 1 1.2 4 1.2 8S2 15 5 15 8.8 12 8.8 8 8 1 5 1Z',
  1: 'M1.8 4.4 5.8 1V15',
  2: 'M1.4 4.8C1.4 2.5 2.9 1 5 1S8.6 2.4 8.6 4.6C8.6 6.7 7.2 8.1 5 10.4L1.4 14.7H9',
  3: 'M1.5 3.5C2.2 1.8 3.5 1 5 1 7.1 1 8.5 2.3 8.5 4.2S7 7.6 4.4 7.6C7.2 7.6 8.8 9 8.8 11.2S7.2 15 5 15C3.1 15 1.7 14.1 1.1 12.4',
  4: 'M6.8 15V1.4L1 10.9H9.4',
  5: 'M8.3 1.3H2.5L1.9 7.6C2.8 6.7 3.9 6.3 5.1 6.3 7.3 6.3 8.8 8 8.8 10.5S7.2 15 4.9 15C3.1 15 1.8 14.2 1.1 12.7',
  6: 'M8.2 2.9C7.5 1.7 6.4 1 5.1 1 2.6 1 1.2 3.8 1.2 8.4 1.2 12.6 2.5 15 5 15 7.3 15 8.8 13.3 8.8 10.7S7.3 6.5 5.2 6.5 1.4 8 1.2 10.2',
  7: 'M1.1 1.3H8.7L4 15',
  8: 'M5 1C2.9 1 1.6 2.3 1.6 4.2S2.9 7.5 5 7.5 8.4 6.1 8.4 4.2 7.1 1 5 1ZM5 7.5C2.6 7.5 1.1 9 1.1 11.2S2.6 15 5 15 8.9 13.5 8.9 11.2 7.4 7.5 5 7.5Z',
  9: 'M1.8 13.1C2.5 14.3 3.6 15 4.9 15 7.4 15 8.8 12.2 8.8 7.6 8.8 3.4 7.5 1 5 1 2.7 1 1.2 2.7 1.2 5.3S2.7 9.5 4.8 9.5 8.6 8 8.8 5.8',
  '.': 'M1.6 14.2H3.4',
};
function digits(s, k) {
  let x = 0;
  const out = [...s].map((c) => {
    const g = `<path d="${DIGIT[c]}" transform="translate(${x})"/>`;
    x += c === '.' ? 7 : 13;
    return g;
  });
  const w = (x - 3) * k;
  return { w, svg: (left, cy) => `<g class="pl" stroke-width="2.7" transform="translate(${f1(left)} ${f1(cy - 8 * k)}) scale(${k})">${out.join('')}</g>` };
}
const arc = (s, r, step, size) =>
  [...s].map((c, i, a) => `<text class="tx" font-size="${size}" y="${f1(size * 0.38 - r)}" transform="rotate(${f1((i - (a.length - 1) / 2) * step)})">${c}</text>`).join('');

const box = (body, cls) => `<svg class="seal ${cls}" viewBox="-111 -111 222 222" aria-hidden="true">${body}</svg>`;

/* alt：同一款的另一個版本，線條款變實心款，實心款變線條款。同主題的書輪流用，卡片才不會十格都一樣 */
const scene = (c, alt, r, body) => `${NIGHT.includes(c) === alt ? '' : fill(circle(r))}${alt ? `<g class="neg">${body}</g>` : body}`;

/* 小的：放在集點卡的格子裡 */
export function sealSmall(c, alt = false) {
  const [y, k] = FIT[c] || [14, 1.2];
  return box(FRAME[c](8) + scene(c, alt, 83, MINI[c] ? MINI[c]() : `<g transform="translate(0 ${y}) scale(${k})">${ART[c]()}</g>`), 'small');
}
/* 大的：有主題、日期、索書號 */
export function sealBig({ c, alt = false, theme, day, code }) {
  const d = digits(day, 1.12);
  const left = -(d.w + 48) / 2;
  return box(
    `${FRAME[c](5.5)}${line(circle(69), 2.2)}${scene(c, alt, 69, ART[c]())}
    ${arc(theme, 80.5, 17.5, 17)}
    ${fill('M-106 34H106V72H-106Z', 'p')}${fill('M-101 38H101L96 53 101 68H-101L-96 53Z')}
    <text class="tx on" x="${f1(left + 19)}" y="59" font-size="17">閱畢</text>${d.svg(left + 48, 53)}
    <text class="tx" y="89" font-size="14">${code}</text>`,
    'big',
  );
}
