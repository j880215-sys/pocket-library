/* 書的樣子：配色、封面、書背
   圖案畫在 art.js。這裡決定每本書用哪一組顏色、書名怎麼排 */

import { ART } from './art.js';

/* 每個主題四組配色：[底, 書名, a, b, d] */
const INK = {
  A: [['#1E5A43', '#FBF3DC', '#F2B93B', '#7FBF8E', '#F5ECD7'], ['#F3E7C4', '#1B4A38', '#2F7F58', '#E9853A', '#A3CC9F'], ['#8CC39A', '#123A2C', '#1E5A43', '#F7E9C2', '#EE7A3E'], ['#F0B63A', '#173F30', '#1E5A43', '#FBF3DC', '#DB4F2B']],
  B: [['#14545C', '#FCEFD9', '#F27C5C', '#6FB9B5', '#F7DFB5'], ['#F6E3C8', '#114A52', '#1B7480', '#EE6F4F', '#9DCFC8'], ['#7FC3BF', '#0E3F47', '#14545C', '#FCEFD9', '#EE6243'], ['#F0765A', '#2E100B', '#14545C', '#FCEFD9', '#F9C77B']],
  C: [['#6B2A4E', '#FDEBDD', '#F29A86', '#B65C86', '#F8D3B8'], ['#F8DCCB', '#5A1F40', '#C2496F', '#F2A25C', '#8C3F67'], ['#E59AA8', '#47142F', '#6B2A4E', '#FDEBDD', '#F6C95C'], ['#3F2347', '#FBE3D6', '#E8A0B4', '#F2B65A', '#8E5AA0']],
  D: [['#C23B2A', '#FFF1DC', '#F7B9A0', '#1E3350', '#F5D9A8'], ['#FBE4D3', '#8A2318', '#D8452F', '#1E3350', '#F2A48C'], ['#1E3350', '#FCE9D8', '#E9573F', '#F4B8A2', '#6E8FB5'], ['#F2A48C', '#5A130C', '#C23B2A', '#FFF1DC', '#1E3350']],
  E: [['#34357A', '#FBF0DC', '#F5A83D', '#8F8CD0', '#F3C9B5'], ['#E6E0F5', '#2C2C6B', '#4A49A0', '#F08C34', '#A9A3DE'], ['#F4B255', '#26245C', '#34357A', '#FBF0DC', '#D8542F'], ['#171B3D', '#F3E9D2', '#F5C453', '#5757A8', '#C9C3EE']],
  F: [['#E0AC3C', '#1E2A1E', '#1F4B38', '#FBF1D6', '#B2592A'], ['#1C3B2E', '#F6E7BE', '#E0AC3C', '#5E9473', '#F6E7BE'], ['#F7EBCB', '#2B2A17', '#C98F1E', '#1F4B38', '#E7C36A'], ['#2A2620', '#F3DDA0', '#E0AC3C', '#8C6A2A', '#F7EBCB']],
  G: [['#1B3A63', '#F7F0E0', '#E5533D', '#8DB7DD', '#F3D28B'], ['#DCE8F1', '#17325A', '#2E66A6', '#E5533D', '#9CC0E0'], ['#2C66A8', '#FFFFFF', '#15305A', '#F7D154', '#BFD9EE'], ['#F2E6D0', '#15305A', '#D9432F', '#1B3A63', '#86AED6']],
  H: [['#A94A1B', '#FFF0DA', '#F6B656', '#5B2410', '#9CCBD6'], ['#FAE6CC', '#5B2410', '#E2702A', '#2F7C8C', '#F6B656'], ['#5A2A17', '#FBE3C2', '#EE8A3C', '#8FC3CC', '#C9743A'], ['#F08C3C', '#3A1508', '#5A2A17', '#FFF0DA', '#2A6F80']],
  I: [['#5A3A9A', '#FFF2D8', '#F9C846', '#F27EA9', '#A78BDB'], ['#EFE3F7', '#442478', '#7A4FC4', '#F26A8D', '#F9C846'], ['#F48FB0', '#3B1452', '#5A3A9A', '#FFF2D8', '#FBD14B'], ['#FBD14B', '#3F2072', '#5A3A9A', '#F26A8D', '#FFF8E4']],
  J: [['#3A4852', '#F4F1E4', '#D3D84F', '#8FA3AD', '#EE7D3B'], ['#E4E9E6', '#25323B', '#4D6472', '#EE7D3B', '#A9BCC4'], ['#C9D04B', '#1F2B33', '#3A4852', '#FAF7E6', '#EE6A33'], ['#1D262C', '#E9EDE4', '#EE7D3B', '#5E7480', '#D3D84F']],
  Z: [['#37474A', '#F5ECD7', '#D9A441', '#7E9A96', '#F5ECD7'], ['#EDE4CF', '#2F3D40', '#5C7C78', '#C8703A', '#B9C7BD'], ['#8FA8A0', '#1E2B2C', '#37474A', '#F5ECD7', '#E0B04C'], ['#5C4A3D', '#F7EBD6', '#D9A441', '#9BB0A8', '#E9D7B8']],
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const wide = (s) => [...s].reduce((n, c) => n + (/[A-Z]/.test(c) ? 0.72 : c === '+' ? 0.6 : c.charCodeAt(0) < 128 ? 0.55 : 1), 0); // 書名大約幾個字寬

/* 直排時，單一個字和縮寫一個一個站直，兩位數併成一格 */
export const vert = (s) =>
  esc(s).replace(/&#?\w+;|[A-Za-z0-9+%]+/g, (m) => {
    if (m[0] === '&') return m;
    if (m.length === 1 || /^[A-Z]{2,4}$/.test(m)) return `<span class="upr">${m}</span>`;
    return m.length === 2 ? `<span class="tcy">${m}</span>` : m;
  });

/* 封面上的作者只放第一位，太長就只放姓 */
export const writer = (w) => {
  const all = String(w || '').replace(/（.*?）/g, '').split(/、|，/).map((x) => x.replace(/[著編]$/, '').trim()).filter(Boolean);
  if (!all.length) return '';
  const a = [...all[0]].length > 8 ? all[0].split('．').at(-1) : all[0];
  return all.length > 1 ? `${a} 等` : a;
};

const memo = new Map();
export function look(b) {
  const key = b.own ? `${b.id}|${b.t}|${b.w}` : b.id;
  if (memo.has(key)) return memo.get(key);
  const [n, lay, title, draw, opt = {}] = ART[b.id] || plain(b);
  const [g, t, a, bb, d] = (INK[b.c] || INK.Z)[n];
  const lines = title.split('/');
  const long = Math.max(...lines.map(wide));
  const cap = lay === 'v' ? [27, 17][lines.length - 1] : lay === 's' ? 13 : lines.length === 1 ? 32 : lines.length === 2 ? 18.5 : 13;
  const room = lay === 'v' ? 92 : lay === 's' ? 78 : lines.length === 1 && long > 3.2 ? 82 : 76;
  const f = opt.f || Math.min(cap, room / long);
  const x = { g, t, lay, lines, f, lh: lay === 's' ? 1.2 : 1.17, svg: draw(), opt, style: `--g:${g};--t:${t};--a:${a};--b:${bb};--d:${d}`, crop: opt.k || (lay === 'b' ? [0, 0, 100] : [0, 44, 100]) };
  memo.set(key, x);
  return x;
}

export const art = (b, crop) => `<svg class="art" viewBox="${crop ? `${crop[0]} ${crop[1]} ${crop[2]} ${crop[2]}` : '0 0 100 144'}" aria-hidden="true">${look(b).svg}</svg>`;

/* 封面。--u 是封面寬度的百分之一，字和圖都跟著它放大縮小 */
export function cover(b) {
  const k = look(b);
  const up = k.lay === 'v' || k.lay === 's';
  const lines = k.lines.map((l) => (up ? vert(l) : esc(l))).join('<br>');
  const w = writer(b.w);
  const one = k.lines.length === 1;
  const h = k.lines.length * k.f * k.lh;
  const long = Math.max(...k.lines.map(wide)) * k.f;
  let pos = 'r';
  let y = 9;
  if (k.lay === 'h' && one && long > 77) { pos = 'u'; y = 9 + h + 2.5; }
  if (k.lay === 'v') { pos = k.opt.w || (long > 70 ? 'l' : 'n'); y = pos === 'l' ? 9 : 9 + long + 5; }
  return `<span class="cv cv-${k.lay}${b.own ? ' own' : ''}" style="${k.style};--f:${k.f.toFixed(2)};--wy:${y.toFixed(1)};--tw:${(k.lines.length * k.f * k.lh).toFixed(1)}">${art(b)}<b class="cv-t">${lines}</b>${w ? `<i class="cv-w cv-${pos}">${esc(w)}</i>` : ''}</span>`;
}

/* 書背。高矮胖瘦由代號決定，同一本書永遠長一樣。px 是整排最高那本的高度 */
export function spec(b) {
  let h = 7;
  for (const c of b.id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  const L = [...b.t].length;
  return { H: L > 10 ? 1 : 0.9 + (h % 6) * 0.02, W: L > 6 ? 0.272 : 0.2 + ((h >> 4) % 4) * 0.014, kind: (h >> 7) % 3 };
}
export function back(b, px) {
  const { H, W, kind } = spec(b);
  const k = look(b);
  const h = px * H, w = px * W;
  let col = [...b.t].length > 6 ? k.lines : [b.t]; // 書名長的分成兩三行
  if (col.length < 2 && [...b.t].length > 6) { const c = [...b.t], m = Math.ceil(c.length / 2); col = [c.slice(0, m).join(''), c.slice(m).join('')]; }
  const per = Math.max(...col.map((l) => [...l].length));
    const f = Math.max(10.5, Math.min(w * [0.5, 0.36, 0.25][Math.min(3, col.length) - 1], (h - w - 33 - 22) / (per * 1.12)));
  return { w, h, html: `<span class="sp sp-${kind}${b.own ? ' own' : ''}" style="${k.style};--f:${f.toFixed(1)}px"><span class="sp-i">${art(b, k.crop)}</span><span class="sp-t"><b>${col.map(vert).join('<br>')}</b></span><i class="sp-n">${esc(b.n)}</i></span>` };
}

/* 清單裡的小書：封面的圖案，加上索書號 */
export const mini = (b, read) => `<span class="mini${read ? ' is-read' : ''}" style="${look(b).style}" aria-hidden="true">${art(b, look(b).crop)}<i>${esc(b.n)}</i></span>`;

/* 自己加的書：書名自動斷行，圖案用書名算出來，同一本永遠一樣 */
function plain(b) {
  let h = 7;
  for (const c of b.id + b.t) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return [h % 4, 'h', breakTitle(b.t), () => tiles(h), { k: [0, 69, 75] }];
}
function breakTitle(t) {
  const words = t.replace(/\//g, '／').match(/[!-~]+\s*|[^!-~\s][，。、：；！？」』》）…]*|\s+/g) || [t];
  const all = wide(t);
  const per = Math.min(7, Math.max(4, all / (all <= 5 ? 1 : all <= 12 ? 2 : 3)));
  const out = [''];
  for (const w of words) {
    if (out.at(-1) && wide(out.at(-1)) + wide(w.trimEnd()) > per + 0.6) {
      if (out.length === 3) { out[2] = `${out[2].trimEnd()}…`; break; }
      out.push('');
    }
    out[out.length - 1] += [...w].slice(0, 14).join('');
  }
  return out.map((l) => l.trim()).filter(Boolean).join('/');
}
function tiles(h) {
  let r = h || 1;
  const pick = (n) => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) >>> 16) % n;
  const shape = ['M0 0H25A25 25 0 0 1 0 25z', 'M0 0A25 25 0 0 1 25 25A25 25 0 0 1 0 0z', 'M0 12.5A12.5 12.5 0 0 1 25 12.5z', 'M0 12.5A12.5 12.5 0 1 1 0 12.6z', 'M0 0H25L0 25z'];
  let out = '';
  for (let i = 0; i < 12; i++) out += `<path class="${'abd'[pick(3)]}" transform="translate(${(i % 4) * 25} ${69 + Math.floor(i / 4) * 25})rotate(${pick(4) * 90} 12.5 12.5)" d="${shape[pick(shape.length)]}"/>`;
  return out;
}
