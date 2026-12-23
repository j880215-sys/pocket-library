// 口袋圖書館：把「內容」資料夾的文字檔，做成 docs 資料夾裡的網頁 APP
// 用法：node build.mjs          檢查內容並產生 docs
//      node build.mjs --check  只檢查內容，不產生檔案
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ART } from './src/art.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'docs');
const CONTENT = path.join(ROOT, '內容');
const CHECK_ONLY = process.argv.includes('--check');

const errors = [];
const warns = [];

/* ---------- 讀內容 ---------- */
function splitItem(s) {
  const i = s.indexOf('｜');
  return i < 0 ? { t: s.trim() } : { t: s.slice(0, i).trim(), d: s.slice(i + 1).trim() };
}

function parseBooks(text, code, file) {
  const books = [];
  let b = null;
  let last = null;
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trimEnd();
    const at = `${file}:${n + 1}`;
    if (!line || line.startsWith('#')) return;
    if (line[0] === '@') {
      b = { id: line.slice(1).trim(), c: code, top: [], pts: [], act: [], qa: [], l: [], r: [], k: [] };
      books.push(b);
      last = null;
      return;
    }
    if (!b) return errors.push(`${at} 內容出現在第一本書之前`);
    const tag = line[0];
    if (line[1] !== ' ') return errors.push(`${at} 標記後面要有一個空格：${line.slice(0, 20)}`);
    const v = line.slice(2).trim();
    const one = { T: 't', S: 's', O: 'o', W: 'w', P: 'p', 1: 'one', Y: 'y', F: 'f', '!': 'note' };
    if (one[tag]) {
      if (b[one[tag]]) errors.push(`${at} ${b.id} 的「${tag}」重複了`);
      b[one[tag]] = v;
      last = null;
    } else if (tag === 'K') b.k = v.split(/[,，、]/).map((x) => x.trim()).filter(Boolean);
    else if (tag === 'R') b.r = v.split(/[,，]/).map((x) => x.trim()).filter(Boolean);
    else if (tag === 'L') b.l.push(v.split(/\s+/)[0]);
    else if (tag === '*' || tag === '-' || tag === '>') {
      last = splitItem(v);
      b[{ '*': 'top', '-': 'pts', '>': 'act' }[tag]].push(last);
    } else if (tag === '+') {
      if (!last) return errors.push(`${at} 子項前面沒有重點`);
      (last.sub ||= []).push(v);
    } else if (tag === 'Q') b.qa.push({ q: v, a: '' });
    else if (tag === 'A') {
      const q = b.qa.at(-1);
      if (!q || q.a) return errors.push(`${at} 答案沒有對應的題目`);
      q.a = v;
    } else errors.push(`${at} 看不懂的標記「${tag}」`);
  });
  return books;
}

const files = fs.readdirSync(CONTENT).filter((f) => /^[A-Z]-.+\.txt$/.test(f)).sort();
const themes = [];
const books = [];
for (const f of files) {
  const code = f[0];
  const name = f.slice(2, -4);
  const list = parseBooks(fs.readFileSync(path.join(CONTENT, f), 'utf8').replace(/^\uFEFF/, ''), code, f);
  list.forEach((b, i) => (b.n = code + String(i + 1).padStart(2, '0')));
  themes.push({ c: code, n: name, side: code <= 'E' ? '心理勵志' : '商業' });
  books.push(...list);
}
const byId = new Map(books.map((b) => [b.id, b]));

/* 遇到什麼狀況 */
const situations = [];
const sitFile = path.join(CONTENT, '情境.txt');
if (fs.existsSync(sitFile)) {
  let s = null;
  fs.readFileSync(sitFile, 'utf8').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    if (line[0] === '@') situations.push((s = { t: line.slice(1).trim(), tip: '', b: [] }));
    else if (line.startsWith('! ')) s.tip = line.slice(2).trim();
    else {
      const [id, why] = line.split('｜');
      if (!byId.has(id)) errors.push(`情境.txt:${n + 1} 找不到這本書：${id}`);
      if (!why) errors.push(`情境.txt:${n + 1} 少了理由`);
      s.b.push([id, why]);
    }
  });
}

/* 集點卡的里程碑：第幾本、哪個主題看完時，給自己的一段話 */
const words = { n: {}, t: {}, all: '', more: [] };
const wordFile = path.join(CONTENT, '里程碑.txt');
if (fs.existsSync(wordFile)) {
  let key = '';
  const blocks = [];
  fs.readFileSync(wordFile, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    if (line[0] === '@') blocks.push({ key: (key = line.slice(1).trim()), at: `里程碑.txt:${n + 1}`, l: [] });
    else if (!key) errors.push(`里程碑.txt:${n + 1} 內容出現在第一個 @ 之前`);
    else blocks.at(-1).l.push(line);
    for (const [, k] of line.matchAll(/\{([^}]*)\}/g)) if (!['第一本', '第一天', '這本', '本數', '天數'].includes(k)) errors.push(`里程碑.txt:${n + 1} 沒有這個代換：{${k}}`);
  });
  for (const { key: k, at, l } of blocks) {
    if (l.length < 2) errors.push(`${at} 「${k}」要有第一行大字和內文`);
    const text = l.join('\n');
    const [box, id] = /^\d+$/.test(k) ? [words.n, +k] : themes.some((t) => t.c === k) ? [words.t, k] : [null, k];
    if (k === '之後') words.more.push(text);
    else if (k === '全部') words.all ? errors.push(`${at} 「全部」重複了`) : (words.all = text);
    else if (!box) errors.push(`${at} 看不懂「@${k}」`);
    else if (box[id]) errors.push(`${at} 「${k}」重複了`);
    else box[id] = text;
  }
}
for (let n = 10; n <= 100; n += 10) if (!words.n[n]) errors.push(`里程碑.txt 缺少第 ${n} 本`);
for (const t of themes) if (!words.t[t.c]) errors.push(`里程碑.txt 缺少主題 ${t.c}`);
if (!words.all || !words.more.length) errors.push('里程碑.txt 缺少「全部」或「之後」');

/* ---------- 檢查 ---------- */
if (byId.size !== books.length) {
  const seen = new Set();
  books.forEach((b) => (seen.has(b.id) ? errors.push(`代號重複：${b.id}`) : seen.add(b.id)));
}
const len = (s) => [...(s || '')].length;
for (const b of books) {
  const e = (m) => errors.push(`${b.n} ${b.t || b.id}：${m}`);
  const w = (m) => warns.push(`${b.n} ${b.t || b.id}：${m}`);
  if (!/^[a-z0-9-]+$/.test(b.id)) e('代號只能用小寫英文、數字和 -');
  for (const [k, name] of Object.entries({ t: '書名', w: '作者', one: '一句話', y: '在談什麼', f: '適合誰', note: '留意' })) if (!b[k]) e(`缺少${name}`);
  if (b.top.length !== 3) e(`第一頁重點要 3 個，現在 ${b.top.length} 個`);
  if (b.pts.length < 6) e(`第二頁重點太少（${b.pts.length} 個）`);
  if (b.act.length < 3) e(`「馬上可以做」太少（${b.act.length} 個）`);
  if (b.qa.length !== 3 || b.qa.some((x) => !x.a)) e('考自己要 3 題，而且都有答案');
  if (b.r.length !== 3) e('延伸閱讀要 3 本');
  for (const id of b.r) if (!byId.has(id)) e(`延伸閱讀找不到 ${id}`);
  if (b.r.includes(b.id)) e('延伸閱讀不能是自己');
  if (b.l.length < 1) e('缺少參考資料');
  for (const u of b.l) {
    try {
      if (!/^https?:$/.test(new URL(u).protocol)) e(`網址不對 ${u}`);
    } catch {
      e(`網址不對 ${u}`);
    }
  }
  if (!b.k.length) w('沒有關鍵字');
  if (len(b.one) > 80) w(`一句話太長（${len(b.one)} 字）`);
  for (const p of [...b.top, ...b.pts]) {
    if (!p.d && !p.sub) e(`重點「${p.t}」沒有說明`);
    if (len(p.t) > 26) w(`重點標題太長：${p.t}`);
    if (len(p.d) > 150) w(`重點說明太長（${len(p.d)} 字）：${p.t}`);
  }
  if (!b.p) w('沒有列出版社');
  if (!ART[b.id]) w('還沒有畫封面（src/art.js），先用自動產生的圖案');
  else if (ART[b.id][2].replace(/\//g, '') !== b.t.replace(/－/g, '')) e(`封面上的書名和內容不一樣：${ART[b.id][2]}`);
}

for (const id in ART) if (!byId.has(id)) warns.push(`src/art.js 有一張封面沒有對應的書：${id}`);

const chars = books.reduce((n, b) => n + len(JSON.stringify([b.one, b.y, b.f, b.top, b.pts, b.act, b.note, b.qa]).replace(/["[\]{},:a-z]/g, '')), 0);
console.log(`共 ${books.length} 本、${themes.length} 個主題、${books.reduce((n, b) => n + b.pts.length + 3, 0)} 個重點、${books.reduce((n, b) => n + b.qa.length, 0)} 題、${situations.length} 個情境、${Object.keys(words.n).length + Object.keys(words.t).length + 1} 個里程碑，約 ${Math.round(chars / 1000) / 10} 萬字`);
if (warns.length) console.log(`\n提醒 ${warns.length} 則：\n- ` + warns.join('\n- '));
if (errors.length) {
  console.error(`\n錯誤 ${errors.length} 則：\n- ` + errors.join('\n- '));
  process.exit(1);
}
if (CHECK_ONLY) process.exit(0);

/* ---------- 輸出 ---------- */
const data = JSON.stringify({ themes, books, situations, words });
// 只覆寫，不刪除任何檔案
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(SRC, OUT, { recursive: true, force: true });
fs.writeFileSync(path.join(OUT, 'books.json'), data);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

// 每個檔案的內容決定版本號：內容沒變，手機就不必重新下載
const walk = (d, base = '') =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(path.join(d, x.name), `${base}${x.name}/`) : [`${base}${x.name}`]));
const assets = [...walk(SRC).filter((f) => f !== 'sw.js'), 'books.json'].sort();
const extra = walk(OUT).filter((f) => !['.nojekyll', 'sw.js', ...assets].includes(f));
if (extra.length) console.log(`\ndocs 裡有用不到的舊檔案，可以自己刪掉：\n- ` + extra.join('\n- '));
const hash = crypto.createHash('sha256');
for (const f of assets) hash.update(f).update(fs.readFileSync(path.join(OUT, f)));
const version = hash.digest('hex').slice(0, 10);

const sw = path.join(OUT, 'sw.js');
if (fs.existsSync(sw)) {
  // 兩張大圖示只有安裝時會用到，不用先存進手機
  const list = ['./', ...assets.filter((f) => f !== 'index.html' && !f.endsWith('-512.png'))];
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__VERSION__', version).replace("['__ASSETS__']", JSON.stringify(list)));
}
const app = path.join(OUT, 'app.js');
const today = new Date().toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' });
if (fs.existsSync(app)) fs.writeFileSync(app, fs.readFileSync(app, 'utf8').replace('__VERSION__', version).replace('__DATE__', today));

const size = assets.reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`\n完成：docs（${assets.length} 個檔案，共 ${(size / 1024).toFixed(0)} KB），版本 ${version}`);
