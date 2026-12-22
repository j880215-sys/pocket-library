// 從 Noto Serif TC（SIL OFL 1.1 授權）取出 APP 會用到的字，做成小字型檔
// 用法：node font.mjs   新增書籍後要重跑，書名才不會缺字
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FONT = process.env.SERIF_FONT || 'C:/Windows/Fonts/NotoSerifTC-VF.ttf';
const OUT = path.join(ROOT, 'src', 'fonts', 'serif.woff2');
const LIST = path.join(ROOT, '字型用字.txt');

// 會用襯線字的地方：書名、副標、作者、一句話、考自己的題目、情境、主題名稱、里程碑的話，以及介面標題
let text = '';
for (const f of fs.readdirSync(path.join(ROOT, '內容'))) {
  if (!f.endsWith('.txt')) continue;
  text += f;
  for (const line of fs.readFileSync(path.join(ROOT, '內容', f), 'utf8').split(/\r?\n/)) {
    if (f === '里程碑.txt') text += line;
    else if (/^[TSW1Q] /.test(line) || line.startsWith('@')) text += line.slice(1);
  }
}
for (const f of ['app.js', 'stamp.js', 'index.html']) {
  const p = path.join(ROOT, 'src', f);
  if (fs.existsSync(p)) text += fs.readFileSync(p, 'utf8');
}
text += '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz，。、；：？！「」『』（）《》〈〉．－—…／％＋×＝～ ';
const chars = [...new Set(text)].filter((c) => c.codePointAt(0) >= 32).sort().join('');

if (fs.existsSync(LIST) && fs.existsSync(OUT) && fs.readFileSync(LIST, 'utf8') === chars) {
  console.log(`字型不用更新（${[...chars].length} 字）`);
  process.exit(0);
}
const buf = await subsetFont(fs.readFileSync(FONT), chars, { targetFormat: 'woff2', variationAxes: { wght: 700 } });
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, buf);
fs.writeFileSync(LIST, chars);
console.log(`字型完成：${[...chars].length} 字，${(buf.length / 1024).toFixed(0)} KB`);
