/* 口袋圖書館：所有紀錄都只存在這支手機的瀏覽器裡（localStorage，名稱 plib:data） */

import { sealSmall, sealBig } from './stamp.js';
import { look, art, back, mini } from './cover.js';
import { startReel } from './reel.js';

const VERSION = '7c0954d6cc';
const KEY = 'plib:data';
const GAPS = [1, 3, 7, 14, 30, 60]; // 複習間隔（天）

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const view = $('#view');
const tabs = $('#tabs');
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- 日期 ---------- */
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (s, n) => {
  const d = new Date(`${s}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const roc = (s) => {
  const [y, m, d] = s.split('-');
  return `${y - 1911}.${m}.${d}`;
};
const md = (s) => {
  const [, m, d] = s.split('-');
  return `${+m} 月 ${+d} 日`;
};

/* ---------- 紀錄 ---------- */
const blank = () => ({ v: 1, seen: {}, stamp: {}, fav: {}, note: {}, mark: {}, todo: [], card: {}, mine: [], set: { fs: 1, theme: 'auto' }, last: null, day: null, tip: {} });
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

// 不管讀到什麼，都整理成正確的形狀，壞掉的資料不會讓 APP 打不開
function tidy(x) {
  const s = blank();
  if (!isObj(x)) return s;
  for (const k of ['seen', 'stamp', 'fav', 'note', 'mark', 'card', 'tip']) if (isObj(x[k])) s[k] = x[k];
  for (const k of ['todo', 'mine']) if (Array.isArray(x[k])) s[k] = x[k].filter(isObj);
  if (isObj(x.set)) for (const k in s.set) if (k in x.set) s.set[k] = x.set[k];
  if (isObj(x.last)) s.last = x.last;
  if (isObj(x.day)) s.day = x.day;
  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
  const isMark = (k) => typeof k === 'string' && /^[tp]\d{1,2}$/.test(k);
  for (const [key, ok] of [['stamp', isDay], ['mark', isMark]]) {
    for (const id in s[key]) {
      s[key][id] = Array.isArray(s[key][id]) ? s[key][id].filter(ok) : [];
      if (!s[key][id].length) delete s[key][id];
    }
  }
  for (const id in s.seen) {
    if (Array.isArray(s.seen[id])) s.seen[id] = [0, 1, 2].map((i) => +s.seen[id][i] || 0);
    else delete s.seen[id];
  }
  for (const id in s.note) if (!isObj(s.note[id]) || typeof s.note[id].t !== 'string') delete s.note[id];
  for (const k in s.card) if (!isObj(s.card[k]) || !isDay(s.card[k].due)) delete s.card[k];
  s.todo = s.todo.filter((x) => typeof x.b === 'string' && Number.isInteger(x.i)).map((x) => ({ b: x.b, i: x.i, at: +x.at || 0, done: +x.done || 0 }));
  // 備份檔可能被改過，書的代號只收 my-英數字，其他的一律不要
  const ids = new Set();
  s.mine = s.mine.filter((b) => /^my-[a-z0-9]{1,40}$/.test(b.id) && typeof b.t === 'string' && b.t && !ids.has(b.id) && ids.add(b.id)).map(tidyOwn);
  return s;
}
function tidyOwn(b) {
  const items = (a) => (Array.isArray(a) ? a.filter((x) => isObj(x) && x.t).map((x) => ({ t: String(x.t), d: x.d ? String(x.d) : '' })) : []);
  const str = (v) => (typeof v === 'string' ? v : '');
  return {
    id: b.id, t: b.t, w: str(b.w), one: str(b.one), y: str(b.y), f: str(b.f), note: str(b.note), raw: str(b.raw), at: +b.at || 0,
    k: [], r: [], l: [], top: items(b.top), pts: items(b.pts), act: items(b.act),
    qa: Array.isArray(b.qa) ? b.qa.filter((x) => isObj(x) && x.q).map((x) => ({ q: String(x.q), a: String(x.a || '') })) : [],
  };
}

let S = blank();
let canSave = true;
let saveTimer = 0;
try {
  S = tidy(JSON.parse(localStorage.getItem(KEY)));
} catch {
  try {
    localStorage.getItem(KEY);
  } catch {
    canSave = false;
  }
}
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
    canSave = true;
  } catch {
    if (canSave) toast('這支手機現在不能存紀錄，可能是無痕模式或空間不足。');
    canSave = false;
  }
}
const save = () => {
  if (!saveTimer) saveTimer = setTimeout(saveNow, 200);
};
addEventListener('pagehide', () => saveTimer && saveNow());
document.addEventListener('visibilitychange', () => document.hidden && saveTimer && saveNow());
addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try {
    S = tidy(JSON.parse(e.newValue));
    reindex();
  } catch {}
});

/* ---------- 書 ---------- */
let DATA = { themes: [], books: [], situations: [], words: { n: {}, t: {}, all: '', more: [] } };
let BOOKS = [];
let BY = new Map();
function reindex() {
  BOOKS = [...DATA.books, ...S.mine.map((b, i) => ({ ...b, c: 'Z', n: `Z${pad(i + 1)}`, own: true }))];
  BY = new Map(BOOKS.map((b) => [b.id, b]));
}
const themeOf = (c) => DATA.themes.find((t) => t.c === c) || { c: 'Z', n: '我加的書', side: '我的' };
const allThemes = () => [...DATA.themes, ...(S.mine.length ? [themeOf('Z')] : [])];
const isRead = (id) => !!S.stamp[id]?.length;
const isFav = (id) => !!S.fav[id];
const skin = (b) => `--c:var(--c${b.c})`;
const own = (b) => (b.own ? ' own' : '');
const size = (s) => [...s].length;

const marks = (b) => `${isRead(b.id) ? ' is-read' : ''}${isFav(b.id) ? ' is-fav' : ''}`;
const state = (b) => [isRead(b.id) && '看過', isFav(b.id) && '收藏'].filter(Boolean).map((x) => `，${x}`).join('');

function spine(b) {
  const x = back(b, 212);
  return `<a class="spine${marks(b)}" href="#/b/${b.id}" data-book style="width:${x.w.toFixed(1)}px;height:${x.h.toFixed(1)}px" aria-label="${esc(b.t)}，${esc(b.w)}${state(b)}">${x.html}</a>`;
}
const row = (b, text, page = 0, find = '') =>
  `<a class="rowb" href="#/b/${b.id}${page ? `/${page}` : ''}" data-book${find ? ` data-hit="${esc(find)}"` : ''}>${mini(b, isRead(b.id))}<span class="rowb-m"><b class="${own(b).trim()}">${esc(b.t)}</b><span>${text ?? esc(b.one)}</span></span>${isFav(b.id) ? icon('ribbon') : ''}</a>`;
const tag = (t, extra = '') => `<span class="tag" style="--c:var(--c${t.c})"><i${t.c === 'F' ? ' class="lite"' : ''}>${t.c}</i>${esc(t.n)}</span>${extra}`;

/* ---------- 圖示 ---------- */
const ICONS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  ribbon: '<path d="M7 3.8h10v16.4l-5-3.8-5 3.8z"/>',
  share: '<path d="M12 15V4M8 7.6 12 3.6l4 4M6 11.5v8.7h12v-8.7"/>',
  find: '<circle cx="11" cy="11" r="6.3"/><path d="m15.8 15.8 4.4 4.4"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  down: '<path d="m6 9.5 6 6 6-6"/>',
  pen: '<path d="M14.6 4.8l4.6 4.6L9.6 19H5v-4.6zM12.2 7.2l4.6 4.6"/>',
  spark: '<path fill="currentColor" d="M12 2.5q1.3 8.2 9.5 9.5-8.2 1.3-9.5 9.5-1.3-8.2-9.5-9.5 8.2-1.3 9.5-9.5z"/>',
  turn: '<path d="M4.6 10.4A7.8 7.8 0 0 1 19 8.2M19.4 13.6A7.8 7.8 0 0 1 5 15.8M19.4 3.8v4.6h-4.6M4.6 20.2v-4.6h4.6"/>',
  box: '<rect x="4.5" y="4.5" width="15" height="15" rx="2"/>',
  home: '<path d="M3.6 11.4 12 4l8.4 7.4M6 9.6v10.2h12V9.6M9.9 19.8v-5.6h4.2v5.6"/>',
  shelf: '<path d="M4.5 5h3.7v12.5H4.5zM10.2 7.5h3.6v10h-3.6zM15.6 6.2l3-.7 2.3 11.6-3 .7zM3 20.4h18"/>',
  review: '<path d="M8.2 7.6V4.4h11.4v11.4h-3.2M4.4 8.2h11.4v11.4H4.4z"/>',
  me: '<path d="M5.5 3.8h13v16.4h-13zM8.6 8h6.8M8.6 11.4h6.8"/><path d="M12.4 15h3v2.4h-3z"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

/* ---------- 提示 ---------- */
let toastTimer;
let toastDo = null;
function toast(msg, label, fn) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${label ? `<button type="button" data-do="toast">${esc(label)}</button>` : ''}`;
  toastDo = fn || null;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), label ? 7000 : 3200);
}

/* ---------- 首頁 ---------- */
function dayBook(force) {
  const today = ymd();
  if (!force && S.day?.d === today && BY.has(S.day.id)) return BY.get(S.day.id);
  const prev = Array.isArray(S.day?.prev) ? S.day.prev : [];
  const fresh = (f) => DATA.books.filter((b) => b.id !== S.day?.id && f(b));
  const pool = [fresh((b) => !isRead(b.id) && !S.seen[b.id] && !prev.includes(b.id)), fresh((b) => !isRead(b.id) && !prev.includes(b.id)), fresh((b) => !isRead(b.id)), fresh(() => true)].find((a) => a.length);
  const b = pool[Math.floor(Math.random() * pool.length)];
  S.day = { d: today, id: b.id, prev: [...prev, b.id].slice(-30) };
  save();
  return b;
}
const due = () => {
  const t = ymd();
  return Object.keys(S.card).filter((k) => S.card[k].due <= t && cardOf(k));
};
function cardOf(k) {
  const [id, i] = k.split('#');
  const b = BY.get(id);
  const x = b?.qa[+i];
  return x ? { k, b, q: x.q, a: x.a } : null;
}

const stop = { d: '', id: '' }; // 書架停在哪一本。隔天打開，換成新的一本
const lead = (b) => `<p class="say${own(b)}${size(b.one) > 47 ? ' long' : ''}">${esc(b.one)}</p><p class="by">《${esc(b.t)}》${esc(b.w.replace(/（.*?）/g, ''))}</p>`;
const lipIn = (b) => tag(themeOf(b.c), '<small>看整排書</small>');
function viewHome() {
  const b = (stop.d === ymd() && BY.get(stop.id)) || dayBook();
  Object.assign(stop, { d: ymd(), id: b.id });
  const now = new Date();
  const n = due().length;
  const last = S.last && BY.get(S.last.id);
  const todo = S.todo.map((x, k) => ({ ...x, k })).filter((x) => !x.done && BY.get(x.b)?.act[x.i]);
  return `
  <div class="wrap"><header class="top"><h1>口袋圖書館</h1><p>${now.getMonth() + 1} 月 ${now.getDate()} 日 星期${'日一二三四五六'[now.getDay()]}</p></header></div>
  <section class="case" aria-label="書架">
    <div class="bay reel"><div class="reel-s" aria-hidden="true"></div><div class="reel-t" tabindex="0" role="group" aria-label="書架，左右滑動換書"></div>
      <button class="reel-b" type="button" data-do="step" data-v="-1" aria-label="上一本">${icon('back')}</button><button class="reel-b" type="button" data-do="step" data-v="1" aria-label="下一本">${icon('next')}</button>
      ${S.tip.swipe ? '' : '<p class="reel-h">左右滑動換書</p>'}</div>
    <a class="lip" id="lip" href="#/shelf" data-do="theme" data-c="${b.c}">${lipIn(b)}</a>
  </section>
  <div class="wrap">
    <div class="lead" id="lead" aria-live="polite">${lead(b)}</div>
    <div class="btns"><a class="btn grow" id="open" href="#/b/${b.id}" data-book>翻開這本</a><button class="btn line" type="button" data-do="reroll">換一本</button></div>
    ${cardStrip()}
    ${n || (last && !isRead(last.id) && last.id !== b.id) ? `<section class="sec"><h2>接著做</h2>
      ${n ? `<a class="slab" href="#/review"><span class="num">${n}</span><span><b>題要複習</b><span class="hint">想一下再看答案，記得更久</span></span></a>` : ''}
      ${last && !isRead(last.id) && last.id !== b.id ? `<a class="slab" href="#/b/${last.id}/${(S.last.p || 0) + 1}" data-book>${mini(last)}<span><b>${esc(last.t)}</b><span class="hint">上次看到「${PAGES[S.last.p || 0]}」</span></span></a>` : ''}
    </section>` : ''}
    ${todo.length ? `<section class="sec"><h2>正在試的事</h2>${todo.slice(0, 4).map(doRow).join('')}${todo.length > 4 ? `<p><a class="btn line small" href="#/me/todo">看全部 ${todo.length} 件</a></p>` : ''}</section>` : ''}
    <section class="sec"><h2>你現在遇到什麼狀況？</h2><div class="chips">${DATA.situations.map((s, k) => `<a class="chip" href="#/s/${k}">${esc(s.t)}</a>`).join('')}</div></section>
    <section class="sec"><h2>還沒想好要看哪本</h2><a class="slab" href="#/flip"><span class="num">${DATA.books.length}</span><span><b>一句話快翻</b><span class="hint">一頁一本，往上滑，喜歡就打開</span></span></a></section>
    ${installCard()}
  </div>`;
}
// 介紹的高度照大部分的書留好，換書時下面的按鈕才不會上下跳
function steady() {
  const box = $('#lead');
  if (!box) return;
  const all = DATA.books.map((b) => b.one).sort((x, y) => size(x) - size(y));
  const p = document.createElement('p');
  p.className = 'say';
  p.style.cssText = 'position:absolute;inset:0 0 auto;min-height:0;visibility:hidden';
  p.textContent = all[Math.floor(all.length * 0.9)];
  box.append(p);
  box.style.setProperty('--say', `${p.offsetHeight}px`);
  p.remove();
}
addEventListener('resize', steady);

let reel = null;
let entered = false;
function startHome() {
  const box = $('.reel');
  if (!box) return;
  let timer = 0;
  steady();
  reel = startReel(box, {
    books: BOOKS, at: stop.id, marks,
    onOpen(b, el) {
      opener = el;
      location.hash = `#/b/${b.id}`;
    },
    // 轉到另一本：主題和按鈕馬上跟著換，介紹等停下來再換，滑很快時字才不會一直閃
    onTurn(b, auto) {
      if (b.id === stop.id) return;
      if (!auto && !S.tip.swipe) { // 會滑了，提示就收起來
        S.tip.swipe = 1;
        save();
        $('.reel-h')?.classList.add('off');
      }
      stop.id = b.id;
      $('#open').href = `#/b/${b.id}`;
      const lip = $('#lip');
      if (lip.dataset.c !== b.c) {
        lip.dataset.c = b.c;
        lip.innerHTML = lipIn(b);
      }
      const box = $('#lead');
      box.classList.add('off');
      clearTimeout(timer);
      timer = setTimeout(() => {
        box.innerHTML = lead(BY.get(stop.id));
        box.classList.remove('off');
      }, 170);
    },
  });
  if (!entered) reel.enter();
  entered = true;
}
// 從桌面再打開 APP：書架再滑進來一次；隔天打開就換成新的一本
let away = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    away = Date.now();
    return;
  }
  const dawn = stop.d !== ymd();
  if (cur !== '' || dlg.open || (!dawn && (scrollY > 160 || Date.now() - away < 2e4))) return;
  if (dawn) scrollAt[''] = 0;
  entered = false;
  render();
});
const doRow = (x) => {
  const b = BY.get(x.b);
  const a = b.act[x.i];
  return `<div class="do"><button class="tick" type="button" data-do="done" data-k="${x.k}" aria-label="做到了：${esc(a.t)}">${icon('box')}</button><div><p>${esc(a.t)}</p><a href="#/b/${b.id}/3">《${esc(b.t)}》</a></div></div>`;
};
let installEvent = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
});
const installCard = () =>
  standalone() || S.tip.install
    ? ''
    : `<section class="sec"><h2>放到手機桌面</h2><p class="hint">像一般 APP 一樣從桌面打開，沒有網路也能看。</p><div class="btns">${installEvent ? '<button class="btn small" type="button" data-do="install">安裝到這支手機</button>' : '<a class="btn small" href="#/me/help">看怎麼放</a>'}<button class="btn line small" type="button" data-do="tip" data-k="install">不用提醒我</button></div></section>`;

/* ---------- 書庫 ---------- */
const F = { q: '', side: '', st: '', list: false, theme: '' };
const themeOk = (t) => (F.theme ? t.c === F.theme : !F.side || t.side === F.side);
const stateOk = (b) => (F.st === 'read' ? isRead(b.id) : F.st === 'new' ? !isRead(b.id) : F.st === 'fav' ? isFav(b.id) : true);

function viewShelf() {
  const read = BOOKS.filter((b) => isRead(b.id)).length;
  return `
  <div class="wrap"><header class="top"><h1>書庫</h1><p>${BOOKS.length} 本${read ? `，看過 ${read} 本` : '，每本三頁'}</p></header></div>
  <div class="find"><div class="wrap">
    <div class="find-in">${icon('find')}<input id="q" type="search" value="${esc(F.q)}" placeholder="找書名、作者或內容" aria-label="找書名、作者或內容" autocomplete="off" enterkeyhint="search"><button class="find-x" type="button" data-do="clearq" aria-label="清除搜尋"${F.q ? '' : ' hidden'}>${icon('x')}</button></div>
    <div class="scroller" id="filters">${filters()}</div>
  </div></div>
  <div id="hits">${hits()}</div>`;
}
function filters() {
  const chip = (on, act, k, v, label) => `<button class="chip" type="button" data-do="${act}" data-k="${k}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
  return [
    F.theme ? `<button class="chip" type="button" data-do="filter" data-k="theme" data-v="" aria-pressed="true">${esc(themeOf(F.theme).n)} ✕</button>` : '',
    chip(!F.side && !F.theme, 'filter', 'side', '', '全部'),
    chip(F.side === '心理勵志', 'filter', 'side', '心理勵志', '心理勵志'),
    chip(F.side === '商業', 'filter', 'side', '商業', '商業'),
    '<hr>',
    chip(F.st === 'new', 'filter', 'st', 'new', '沒看過'),
    chip(F.st === 'read', 'filter', 'st', 'read', '看過'),
    chip(F.st === 'fav', 'filter', 'st', 'fav', '收藏'),
    F.theme ? '' : `<hr>${chip(F.list, 'filter', 'list', '1', '用清單看')}`,
  ].join('');
}
function hits() {
  if (F.q.trim()) {
    const all = search(F.q);
    const r = all.filter((x) => themeOk(themeOf(x.b.c)) && stateOk(x.b));
    const word = `「${esc(F.q.trim())}」`;
    const msg = r.length ? `找到 ${r.length} 本` : all.length ? `這個範圍裡沒有${word}，全部的書裡有 ${all.length} 本。` : `找不到${word}。換個短一點的詞試試，例如「焦慮」「主管」「存錢」。`;
    return `<div class="wrap"><p class="hint" role="status">${msg}</p>${!r.length && all.length ? '<div class="btns"><button class="btn line small" type="button" data-do="everywhere">在全部的書裡找</button></div>' : ''}${r.map((x) => row(x.b, x.text, x.page, x.hit)).join('')}</div>`;
  }
  const groups = allThemes()
    .filter(themeOk)
    .map((t) => ({ t, list: BOOKS.filter((b) => b.c === t.c && stateOk(b)) }))
    .filter((g) => g.list.length);
  if (!groups.length) return `<div class="wrap"><p class="hint">${{ fav: '還沒有收藏的書。打開一本書，點右上角的緞帶就會收進來。', read: '還沒有蓋章的書。看到第三頁最下面，就可以蓋章。', new: '這裡的書都看過了。' }[F.st] || '這裡沒有書。'}</p></div>`;
  if (F.list || F.theme) return `<div class="case">${groups.map((g) => `<div class="lip">${tag(g.t, `<small>${g.list.length} 本</small>`)}</div><div class="wrap">${g.list.map((b) => row(b)).join('')}</div>`).join('')}</div>`;
  return `<div class="case">${groups.map((g) => `<section class="bay" aria-label="${esc(g.t.n)}"><div class="row" data-row="${g.t.c}">${g.list.map((b) => spine(b)).join('')}</div></section><a class="lip" href="#/shelf" data-do="theme" data-c="${g.t.c}" aria-label="看「${esc(g.t.n)}」的清單">${tag(g.t, `<small>${g.list.length} 本</small>`)}</a>`).join('')}</div>`;
}

const plain = (s) => s.normalize('NFKC').toLowerCase().replace(/[\s.,·・‧、，。;:!?；：！？「」『』()《》〈〉_\-–—]/g, '');
function corpus(b) {
  if (b.x) return b.x;
  const seg = [];
  const add = (p, ...t) => {
    const s = t.filter(Boolean).join('：');
    if (s) seg.push({ p, s, z: plain(s), t: t[0] });
  };
  add(1, b.one);
  add(1, b.y);
  add(1, b.f);
  b.top.forEach((x) => add(1, x.t, x.d));
  b.pts.forEach((x) => add(2, x.t, [x.d, ...(x.sub || [])].filter(Boolean).join('；')));
  b.act.forEach((x) => add(3, x.t, x.d));
  add(3, b.note);
  b.qa.forEach((x) => add(3, x.q, x.a));
  const head = plain([b.t, b.s, b.o, b.w, b.p, b.n].filter(Boolean).join('|'));
  const keys = plain(`${b.k.join('|')}|${themeOf(b.c).n}`);
  return (b.x = { seg, title: plain(b.t), head, keys, all: `${head}|${keys}|${seg.map((s) => s.z).join('|')}` });
}
function search(q) {
  const raw = q.trim().split(/\s+/);
  const terms = raw.map(plain).filter(Boolean);
  if (!terms.length) return [];
  const out = [];
  for (const b of BOOKS) {
    const x = corpus(b);
    if (!terms.every((t) => x.all.includes(t))) continue;
    const found = x.seg.filter((s) => terms.some((t) => s.z.includes(t)));
    const best = found.find((s) => terms.every((t) => s.z.includes(t))) || found[0];
    let score = Math.min(20, found.length);
    for (const t of terms) score += x.title.includes(t) ? 100 : x.head.includes(t) ? 60 : x.keys.includes(t) ? 30 : 0;
    const at = terms.every((t) => x.head.includes(t)) ? null : best; // 書名、作者就符合的，從第一頁看起
    out.push({ b, score, text: at ? snippet(at.s, raw) : esc(b.one), page: at ? at.p : 0, hit: at ? at.t : '' });
  }
  return out.sort((a, b) => b.score - a.score);
}
function snippet(s, raw) {
  const low = s.toLowerCase();
  const at = Math.min(...raw.map((t) => low.indexOf(t.toLowerCase())).filter((i) => i >= 0));
  const from = Number.isFinite(at) && at > 24 ? at - 14 : 0;
  const cut = (from ? '…' : '') + s.slice(from, from + 84) + (s.length > from + 84 ? '…' : '');
  const re = new RegExp(raw.map((t) => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
  return esc(cut).replace(re, (m) => `<mark>${m}</mark>`);
}

/* ---------- 情境、快翻 ---------- */
function viewSituation({ b: k }) {
  const s = DATA.situations[+k];
  if (!s) return viewHome();
  return `<div class="wrap"><button class="back" type="button" data-do="back">${icon('back')}首頁</button><header class="top"><h1>${esc(s.t)}</h1></header>
    ${s.b.map(([id, why]) => row(BY.get(id), esc(why))).join('')}
    ${s.tip ? `<div class="note"><p>${esc(s.tip)}</p></div>` : ''}
    <section class="sec"><h2>其他狀況</h2><div class="chips">${DATA.situations.map((x, i) => (i === +k ? '' : `<a class="chip" href="#/s/${i}">${esc(x.t)}</a>`)).join('')}</div></section></div>`;
}
let flipOrder = null;
function viewFlip() {
  if (!flipOrder) {
    const mix = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    flipOrder = [...mix(DATA.books.filter((b) => !isRead(b.id))), ...mix(DATA.books.filter((b) => isRead(b.id)))].map((b) => b.id);
  }
  return `<div class="flip" tabindex="0" aria-label="一句話快翻">${flipOrder.map((id, i) => {
    const b = BY.get(id);
    return `<section class="leaf" style="${look(b).style}">${art(b, look(b).crop)}<p>${i + 1} / ${flipOrder.length}</p><p class="big">${esc(b.one)}</p><div><p class="who"><b>${esc(b.t)}</b>${esc(b.w.replace(/（.*?）/g, ''))}</p><div class="btns"><a class="btn grow" href="#/b/${b.id}" data-book>翻開這本</a><button class="btn line" type="button" data-do="fav" data-id="${b.id}" aria-pressed="${isFav(b.id)}">${isFav(b.id) ? '已收藏' : '收藏'}</button></div></div></section>`;
  }).join('')}</div>`;
}

/* ---------- 讀一本書 ---------- */
const PAGES = ['精華', '重點', '用起來'];
const HOSTS = {
  'thenewslens.com': '關鍵評論網', 'managertoday.com.tw': '經理人', 'vocus.cc': '方格子', 'gvm.com.tw': '遠見', 'city.gvm.com.tw': '遠見',
  'businessweekly.com.tw': '商業周刊', 'smart.businessweekly.com.tw': 'Smart 智富', 'cw.com.tw': '天下雜誌', 'bnext.com.tw': '數位時代',
  'businesstoday.com.tw': '今周刊', 'cna.com.tw': '中央社', 'inside.com.tw': 'INSIDE', 'en.wikipedia.org': '維基百科（英文）',
  'commonhealth.com.tw': '康健', 'ctee.com.tw': '工商時報', 'ithome.com.tw': 'iThome', 'ithelp.ithome.com.tw': 'iT 邦幫忙', 'shortform.com': 'Shortform（英文）',
  'stockfeel.com.tw': '股感', 'blog.udn.com': '聯合新聞網部落格', 'health.udn.com': '元氣網', 'health.tvbs.com.tw': 'TVBS 健康', 'news.tvbs.com.tw': 'TVBS 新聞',
  'eslite.com': '誠品', 'counseling.sinica.edu.tw': '中央研究院', 'news.harvard.edu': '哈佛大學（英文）', 'pon.harvard.edu': '哈佛談判專案（英文）',
  'knowledge.wharton.upenn.edu': '華頓商學院（英文）', 'executiveeducation.wharton.upenn.edu': '華頓商學院（英文）', 'pmc.ncbi.nlm.nih.gov': '美國國家醫學圖書館（英文）',
  'weforum.org': '世界經濟論壇（英文）', 'histock.tw': 'HiStock', 'yourator.co': 'Yourator', 'uptogo.com.tw': 'UP TO GO',
};
const hostName = (u) => {
  const h = new URL(u).hostname.replace(/^www\./, '');
  return HOSTS[h] || h;
};
const NUM = ['', '一', '兩', '三', '四', '五'];

function point(b, x, key) {
  const on = S.mark[b.id]?.includes(key);
  return `<li class="pt${on ? ' on' : ''}"><h3><span>${esc(x.t)}</span></h3>${x.d ? `<p>${esc(x.d)}</p>` : ''}${x.sub ? `<ul class="sub">${x.sub.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}<button class="pen" type="button" data-do="mark" data-id="${b.id}" data-k="${key}" aria-pressed="${!!on}" aria-label="畫線：${esc(x.t)}">${icon('pen')}</button></li>`;
}
const STAMPER = '<span class="stamper" aria-hidden="true"><i></i></span>';
function pocket(b, fresh) {
  const dates = S.stamp[b.id] || [];
  const day = dates.at(-1);
  const today = dates.includes(ymd());
  const many = b.qa.length && `${NUM[b.qa.length] || ` ${b.qa.length} `}題`;
  return `<section class="pocket" id="pocket" aria-label="借閱單" tabindex="-1">
    <div class="slip${fresh ? ' hit' : ''}"><div class="slip-h"><span>看完日期</span><span class="${own(b).trim()}">${b.n} ${esc(b.t)}</span></div>
      <div class="pad">${day ? seal(b, day, fresh ? 'new' : '') : `<span class="ghost" aria-hidden="true">${sealSmall(b.c, isAlt(b))}</span><p>看完就蓋在這裡</p>`}${fresh ? STAMPER : ''}</div>
      ${dates.length > 1 ? `<ol class="cells" aria-label="每一次看完的日期">${dates.map((d, i) => `<li><span class="date" style="--r:${[-5, 3, -2, 4, -4, 2][i % 6]}deg">${roc(d)}</span></li>`).join('')}</ol>` : ''}</div>
    <div class="pouch">${today ? '' : `<button class="btn" type="button" data-do="stamp" data-id="${b.id}">${dates.length ? '又看完一次，再蓋章' : '看完了，蓋章'}</button>`}
      <p>${today ? `今天蓋好章了。${many ? `這本的${many}會排進複習，明天先問你一次。` : ''}` : many ? `蓋章後，上面${many}明天會問你一次。記得的話，之後隔 3、7、14、30、60 天再問。` : '蓋章後，集點卡會多一格。'}</p>
      ${dates.length ? `<div class="pouch-b"><a href="#/me/card">看集點卡</a>${today ? `<button type="button" data-do="unstamp" data-id="${b.id}">蓋錯了，拿掉今天的章</button>` : ''}</div>` : ''}</div></section>`;
}

/* ---------- 集點卡 ---------- */
const CARD = 10; // 一張卡幾格
// 蓋章的顏色、歪的角度、油墨斑駁的位置：由書的代號決定，同一本永遠一樣
const inked = (b) => {
  let h = 5;
  for (const c of b.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `--k:var(--k${b.c});--r:${(h % 15) - 7}deg;--mx:${h % 211}px;--my:${(h >> 6) % 197}px`;
};
const isAlt = (b) => /^[A-Z]\d*[02468]$/.test(b.n); // 同主題的書，單號和雙號用不同款
const seal = (b, day, cls = '') =>
  `<span class="inked ${cls}" style="${inked(b)}" role="img" aria-label="${roc(day)} 看完的章">${sealBig({ c: b.c, alt: isAlt(b), theme: themeOf(b.c).n, day: roc(day), code: b.n })}</span>`;

// 看完的書，照第一次蓋章的日期排
const collected = () =>
  Object.entries(S.stamp)
    .filter(([id]) => BY.has(id))
    .map(([id, d]) => ({ b: BY.get(id), d: d[0] }))
    .sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));

// 會翻面的格子。自己加過書的話，「全部看完」不一定落在最後一格，就不標
const isGoal = (n) => !!DATA.words.n[n] || n % CARD === 0 || (n === BOOKS.length && !S.mine.length);
const nextGoal = (n) => {
  for (let k = n + 1; k <= BOOKS.length; k++) if (isGoal(k)) return k;
  return 0;
};
// 已經到達的里程碑，照時間排。都是從蓋章紀錄算出來的，復原或還原備份都不會錯
function reached(list = collected()) {
  const out = [];
  list.forEach((x, i) => isGoal(i + 1) && (DATA.words.n[i + 1] || (i + 1) % CARD === 0) && out.push({ k: `n${i + 1}`, n: i + 1, i }));
  const whole = (c) => {
    const all = DATA.books.filter((b) => !c || b.c === c).length;
    const got = list.map((x, i) => [x, i]).filter(([x]) => !x.b.own && (!c || x.b.c === c));
    return all && got.length === all ? { n: all, i: got.at(-1)[1] } : null;
  };
  for (const t of DATA.themes) {
    const w = whole(t.c);
    if (w) out.push({ k: `t${t.c}`, t, ...w });
  }
  const w = whole('');
  if (w) out.push({ k: 'all', ...w });
  return out.sort((x, y) => x.i - y.i);
}
const inWords = (d, ref) => `${d.slice(0, 4) === ref.slice(0, 4) ? '' : `${d.slice(0, 4) - 1911} 年 `}${md(d)}`;
function words(m, list) {
  const w = DATA.words;
  const raw = (m.t ? w.t[m.t.c] : m.k === 'all' ? w.all : w.n[m.n] || w.more[(m.n / CARD) % w.more.length]) || '';
  const [first, now] = [list[0], list[m.i]];
  const put = {
    第一本: first.b.t, 第一天: inWords(first.d, now.d), 這本: now.b.t, 本數: m.n,
    天數: Math.round((new Date(`${now.d}T12:00:00`) - new Date(`${first.d}T12:00:00`)) / 864e5) + 1,
  };
  const [head, ...rest] = raw.replace(/\{([^}]+)\}/g, (_, k) => put[k] ?? '').split('\n');
  return { head, rest };
}
const goalName = (m) => (m.t ? `看完「${m.t.n}」` : m.k === 'all' ? '看完整座書庫' : m.n % CARD ? `第 ${m.n} 本` : `集滿第 ${m.n / CARD} 張`);

const slots = (cells) => `<ol class="slots">${cells.map((x) => `<li>${x}</li>`).join('')}</ol>`;
function cardFace(k, list, { still = false, fresh = 0 } = {}) {
  const from = k * CARD;
  const size = Math.min(CARD, BOOKS.length - from);
  const mine = list.slice(from, from + size);
  const left = size - mine.length;
  const body = Array.from({ length: size }, (_, i) => {
    const n = from + i + 1;
    const x = mine[i];
    if (!x) return `<span class="slot empty${isGoal(n) ? ' goal' : ''}${i === mine.length ? ' now' : ''}">${isGoal(n) ? icon('spark') : ''}<span>${n}</span></span>`;
    const look = `class="slot inked${fresh === n ? ' fresh' : ''}" style="${inked(x.b)}"`;
    const name = `第 ${n} 格，《${esc(x.b.t)}》，${roc(x.d)} 看完`;
    return still ? `<span ${look} role="img" aria-label="${name}">${sealSmall(x.b.c, isAlt(x.b))}</span>` : `<button type="button" ${look} data-do="peek" data-id="${x.b.id}" aria-label="${name}">${sealSmall(x.b.c, isAlt(x.b))}</button>`;
  });
  return `<div class="pcard"><div class="pc-h"><b>口袋圖書館集點卡</b><span>第 ${k + 1} 張</span></div>${slots(body)}<p class="pc-f">${left ? (mine.length ? `再 ${left} 本集滿` : '看完一本，蓋一格') : `${roc(mine[0].d)} 到 ${roc(mine.at(-1).d)}`}</p></div>`;
}
const sheetFace = (title, foot, body) => `<div class="pcard"><div class="pc-h"><b>口袋圖書館集點卡</b><span>${title}</span></div>${body}<p class="pc-f">${foot}</p></div>`;
function frontOf(m, list, opts) {
  if (m.t) return sheetFace(esc(m.t.n), `${m.n} 本都看完了`, `<div class="pad">${seal({ id: `theme-${m.t.c}`, c: m.t.c, n: `${m.n}/${m.n}` }, list[m.i].d, opts?.fresh ? 'fresh' : '')}</div>`);
  if (m.k === 'all') return sheetFace('整座書庫', `${m.n} 本都看完了`, slots(DATA.themes.map((t) => `<span class="slot inked" style="${inked({ id: `theme-${t.c}`, c: t.c })}" role="img" aria-label="${esc(t.n)}">${sealSmall(t.c)}</span>`)));
  return cardFace(Math.floor((m.n - 1) / CARD), list.slice(0, Math.ceil(m.n / CARD) * CARD), { ...opts, fresh: opts?.fresh ? m.n : 0 });
}
function rearOf(m, list) {
  const { head, rest } = words(m, list);
  const x = list[m.i];
  return `<div class="rear"><span class="rear-s" aria-hidden="true">${sealSmall(x.b.c)}</span><h2>${esc(head)}</h2>${rest.map((p) => `<p>${esc(p)}</p>`).join('')}<p class="rear-f"><span>${goalName(m)}</span><span>${roc(x.d)}</span></p></div>`;
}
const cardMini = (list, k) => `<span class="mcard" aria-hidden="true">${Array.from({ length: CARD }, (_, i) => { const x = list[k * CARD + i]; return `<i${x ? ` style="background:var(--k${x.b.c})"` : ''}></i>`; }).join('')}</span>`;
const nowCard = (list) => Math.min(Math.floor(list.length / CARD), Math.ceil(BOOKS.length / CARD) - 1);
const nextLine = (n) => {
  const g = nextGoal(n);
  const left = BOOKS.length - n;
  return !n ? '看完一本書，蓋下第一個章' : g ? `再 ${g - n} 本，翻面看一段話` : left ? `再 ${left} 本，全部看完` : '每一本都看完了';
};
const nextUp = (n) => {
  const g = nextGoal(n);
  return !g ? `${nextLine(n)}。` : g % CARD ? `再 ${g - n} 本，卡片會翻面，出現一段給自己的話。` : '集滿的時候，卡片會翻面，出現一段給自己的話。';
};
function cardStrip() {
  const list = collected();
  const k = nowCard(list);
  return `<a class="slab strip" href="#/me/card">${cardMini(list, k)}<span><b>集點卡第 ${k + 1} 張</b><span class="hint">${nextLine(list.length)}</span></span></a>`;
}
function viewCard() {
  const list = collected();
  const n = list.length;
  const goals = reached(list).reverse();
  const count = (c) => list.filter((x) => !x.b.own && x.b.c === c).length;
  return `${cardFace(nowCard(list), list)}
    <p class="hint under">${n ? `已經看完 ${n} 本。${nextUp(n)}` : '看完一本書，在第三頁最下面蓋章，就會蓋到這張卡上。蓋到有星星的格子，卡片會翻面，出現一段給自己的話。'}</p>
    <section class="sec"><h2>主題章</h2><p class="hint">每看完一本，章就多上一點墨。整個主題看完，也會有一段話。</p><div class="themes">${DATA.themes.map((t) => {
      const all = DATA.books.filter((b) => b.c === t.c).length;
      const got = count(t.c);
      return `<a href="#/shelf" data-do="theme" data-c="${t.c}"><span class="fillup" style="--k:var(--k${t.c});--p:${Math.round((got / all) * 100)}%" aria-hidden="true"><span>${sealSmall(t.c)}</span><span>${sealSmall(t.c)}</span></span><span><b>${esc(t.n)}</b><span class="hint">${got === all ? '集滿了' : `${got} / ${all}`}</span></span></a>`;
    }).join('')}</div></section>
    ${goals.length ? `<section class="sec"><h2>給自己的話</h2>${goals.map((m) => {
      if (!m.t && m.k !== 'all' && m.n % CARD === 0) return `<div class="kept"><div class="turn"><div class="face">${frontOf(m, list)}</div><div class="face" inert>${rearOf(m, list)}</div></div><button class="btn line small" type="button" data-do="turn">${icon('turn')}<span>翻面看那段話</span></button></div>`;
      const { head, rest } = words(m, list);
      return `<div class="memo" style="--k:var(--k${list[m.i].b.c})"><h3>${esc(head)}</h3>${rest.map((p) => `<p>${esc(p)}</p>`).join('')}<p class="hint">${goalName(m)}，${roc(list[m.i].d)}</p></div>`;
    }).join('')}</section>` : ''}`;
}
// 到達里程碑：先看到卡片蓋滿，再自己翻到背面
function cheer(goals, after) {
  const [m, ...more] = goals;
  if (!m) return after?.();
  const list = collected();
  if (!reached(list).some((x) => x.k === m.k)) return after?.(); // 慶祝之前就把章拿掉了
  openBox(`<div class="stage cheer">${confetti()}<div class="turn"><div class="face">${frontOf(m, list, { still: true, fresh: true })}</div><div class="face" inert>${rearOf(m, list)}</div></div>
    <div class="btns"><button class="btn grow" type="button" data-do="closebox" autofocus>收下</button>${more.length ? '' : '<a class="btn line" href="#/me/card">看集點卡</a>'}</div></div>`, goalName(m), () => cheer(more, after));
  const card = $('.turn', dlg);
  setTimeout(() => card.isConnected && flip(card, true), 1500);
}
const confetti = () => `<span class="bits" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.3;
  const d = 150 + ((i * 53) % 90);
  return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * 1.15)}px;--t:${(i * 67) % 360}deg;--k:${['#FFD25E', '#7FE0B0', '#FF8F6B', '#B9A8FF', '#7CC7FF'][i % 5]}"></i>`;
}).join('')}</span>`;
function flip(el, on = !el.classList.contains('over')) {
  el.classList.toggle('over', on);
  const [a, b] = el.children;
  a.inert = on;
  b.inert = !on;
  return on;
}

/* 蓋在畫面上面的小視窗 */
const dlg = $('#box');
let afterBox = null;
function openBox(html, name, after) {
  dlg.innerHTML = html;
  dlg.setAttribute('aria-label', name);
  afterBox = after || null;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
dlg.addEventListener('close', () => {
  const f = afterBox;
  afterBox = null;
  dlg.innerHTML = '';
  f?.();
});
dlg.addEventListener('click', (e) => (e.target === dlg || e.target.classList.contains('stage')) && dlg.close());

function viewReader({ b: id, c: pg }) {
  const b = BY.get(id);
  if (!b) return `<div class="wrap"><header class="top"><h1>找不到這本書</h1></header><p class="hint">可能是網址打錯，或這本書只存在另一支手機。</p><div class="btns"><a class="btn" href="#/shelf">回書庫</a></div></div>`;
  // 書名照封面的斷行。最長的一行決定字的大小，字再大也不會超出畫面
  const lines = b.own ? [b.t] : look(b).lines;
  const L = Math.max(...lines.map(size));
  const f = lines.length > 1 ? (L <= 5 ? 2.25 : L <= 7 ? 2 : 1.875) : L <= 5 ? 2.75 : L <= 8 ? 2.25 : L <= 11 ? 1.875 : 1.625;
  const top = b.top.length ? b.top : b.pts.slice(0, 3);
  const info = [b.p && `出版社：${esc(b.p)}`, b.o && `原文書名：${esc(b.o)}`].filter(Boolean).join('<br>');
  const p1 = `<header class="band" style="--f:${f}rem;--col:${L};--row:${b.own ? Math.ceil(L / 9) : lines.length};--fit:calc((100vw - 2 * var(--pad)) / ${Math.min(b.own ? 9 : 99, L) * 1.03})">${art(b, look(b).crop)}<div class="wrap"><span class="stk">${b.n}</span><h1 class="${own(b).trim()}">${lines.map(esc).join('<br>')}</h1>${b.s ? `<p class="band-s">${esc(b.s)}</p>` : ''}<p class="band-w">${esc(b.w)}</p></div></header>
    <div class="wrap">
      ${b.one ? `<p class="say${own(b)}">${esc(b.one)}</p>` : ''}
      ${b.y ? `<h2>這本在談什麼</h2><p>${esc(b.y)}</p>` : ''}
      ${b.f ? `<h2>適合誰看</h2><p>${esc(b.f)}</p>` : ''}
      ${top.length ? `<h2>先記住這${NUM[top.length] || '些'}件事</h2><ul class="pts">${top.map((x, i) => point(b, x, b.top.length ? `t${i}` : `p${i}`)).join('')}</ul>` : ''}
      ${b.pts.length ? `<button class="btn next" type="button" data-do="page" data-p="1">看全部 ${b.pts.length} 個重點</button>` : ''}
      ${info ? `<p class="hint colophon">${info}</p>` : ''}
    </div>`;
  const p2 = `<div class="wrap"><h2 style="padding-top:22px">全部重點</h2><p class="hint">點鉛筆可以畫線，畫過的會收在「我的」。</p><ul class="pts">${b.pts.map((x, i) => point(b, x, `p${i}`)).join('')}</ul>
      <button class="btn next" type="button" data-do="page" data-p="2">把它用起來</button></div>`;
  const p3 = `<div class="wrap" style="padding-top:22px">
      ${b.act.length ? `<h2>馬上可以做</h2>${b.act.map((x, i) => {
        const on = S.todo.some((t) => t.b === b.id && t.i === i && !t.done);
        return `<div class="act"><div><h3>${esc(x.t)}</h3>${x.d ? `<p>${esc(x.d)}</p>` : ''}</div><button class="btn line small" type="button" data-do="try" data-id="${b.id}" data-i="${i}" aria-pressed="${on}" aria-label="${on ? '取消' : '我要試'}：${esc(x.t)}">${on ? '在試了' : '我要試'}</button></div>`;
      }).join('')}` : ''}
      ${b.note ? `<div class="note"><h2>看的時候留意</h2><p>${esc(b.note)}</p></div>` : ''}
      <h2 style="margin-top:30px"><label for="mynote">我會用在</label></h2>
      <textarea id="mynote" data-note="${b.id}" rows="3" placeholder="這本書讓我想到……，我打算……">${esc(S.note[b.id]?.t)}</textarea><p class="saved" id="saved" aria-live="polite"></p>
      ${b.qa.length ? `<h2>考考自己</h2><p class="hint">先在心裡回答，再點開看。</p>${b.qa.map((x) => `<details class="qa"><summary>${esc(x.q)}${icon('down')}</summary><p>${esc(x.a) || '（沒有寫答案）'}</p></details>`).join('')}` : ''}
      ${pocket(b)}
      ${b.r.length ? `<h2 style="margin-top:36px">接著看</h2><div class="more">${b.r.map((x) => BY.get(x)).filter(Boolean).map((x) => row(x)).join('')}</div>` : ''}
      ${b.l.length ? `<h2 style="margin-top:30px">參考資料</h2><p class="hint">重點是參考這些資料，用自己的話整理的。想看完整內容，請找原書。</p><p class="src">${b.l.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(hostName(u))}</a>`).join('')}</p>` : ''}
      <div class="btns" style="padding-top:28px"><button class="btn line grow" type="button" data-do="home">${icon('home')}回首頁</button></div>
      ${b.own ? `<div class="btns"><a class="btn line small" href="#/me/add/${b.id}">修改這本</a><button class="btn warn small" type="button" data-do="delbook" data-id="${b.id}">刪除這本</button></div>` : ''}
    </div>`;
  return `<section class="reader" style="${skin(b)};${look(b).style}" data-id="${b.id}">
    <div class="rbar"><button class="ic" type="button" data-do="back" aria-label="回上一頁">${icon('back')}</button><button class="ic ic-t" type="button" data-do="home" aria-label="回首頁">${icon('home')}<span>首頁</span></button><p class="${own(b).trim()}" aria-hidden="true">${esc(b.t)}</p><button class="ic" type="button" data-do="share" data-id="${b.id}" aria-label="分享這本書">${icon('share')}</button><button class="ic" type="button" data-do="fav" data-id="${b.id}" aria-pressed="${isFav(b.id)}" aria-label="收藏">${icon('ribbon')}</button></div>
    <div class="pages">${[p1, p2, p3].map((h, i) => `<article class="page" aria-label="${PAGES[i]}" tabindex="-1">${h}</article>`).join('')}</div>
    <nav class="rtabs" aria-label="三頁重點">${PAGES.map((n, i) => `<button type="button" data-do="page" data-p="${i}" aria-current="${i === +(pg || 1) - 1}">${n}</button>`).join('')}</nav>
  </section>`;
}

let hit = ''; // 從搜尋結果點進來時，要直接捲到的那一段
let R = null; // 正在看的書 { id, p, pages }
function startReader({ b: id, c: pg }) {
  const el = $('.reader');
  if (!el) return;
  const pages = $('.pages', el);
  const kids = $$('.page', pages);
  const me = (R = { id, p: -1, pages, kids });
  const slim = () => el.classList.toggle('slim', me.p > 0 || kids[0].scrollTop > 96);
  const sync = () => {
    const w = pages.clientWidth;
    if (!w || R !== me) return; // 已經離開這本書
    const i = Math.max(0, Math.min(2, Math.round(pages.scrollLeft / w)));
    if (i === me.p) return;
    me.p = i;
    $$('.rtabs [data-p]', el).forEach((t) => t.setAttribute('aria-current', +t.dataset.p === i));
    kids.forEach((k, j) => (k.inert = j !== i));
    slim();
    (S.seen[id] ||= [0, 0, 0])[i] = Date.now();
    S.last = { id, p: i, at: Date.now() };
    save();
    try {
      history.replaceState(history.state, '', `#/b/${id}/${i + 1}`);
    } catch {} // 短時間翻太多次，Safari 會拒絕改網址，不影響閱讀
  };
  me.sync = sync;
  pages.addEventListener('scroll', sync, { passive: true });
  pages.addEventListener('pointerdown', () => (me.want = -1), { passive: true }); // 手指一碰，就由手指決定翻到哪頁
  kids[0].addEventListener('scroll', slim, { passive: true });
  const first = Math.max(0, Math.min(2, (+pg || 1) - 1));
  pages.scrollLeft = first * pages.clientWidth;
  sync();
  if (hit) {
    const at = $$('h3, p, summary', kids[first]).find((x) => x.textContent === hit);
    const box = at?.closest('.pt, .act, .note, .qa') || at;
    if (box) {
      box.scrollIntoView({ block: 'center', behavior: 'instant' });
      box.classList.add('found-here');
    }
    hit = '';
  }
  // 轉成橫的或改變大小時，留在同一頁
  me.ro = new ResizeObserver(() => (pages.scrollLeft = me.p * pages.clientWidth));
  me.ro.observe(pages);
}
function toPage(i) {
  if (!R) return;
  const me = R;
  const slide = (behavior) => me.pages.scrollTo({ left: i * me.pages.clientWidth, behavior });
  me.want = i;
  me.kids[i].inert = false;
  if (i !== me.p) me.kids[i].scrollTop = 0;
  slide('smooth');
  // 有些情況瀏覽器不播捲動動畫，時間到了還沒翻過去，就直接翻
  setTimeout(() => {
    if (R !== me || me.want !== i || me.p === i) return;
    slide('instant');
    me.sync();
  }, 650);
}

/* ---------- 複習 ---------- */
let Q = null;
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
function viewReview() {
  if (Q && Q.i < Q.list.length) {
    const x = Q.list[Q.i];
    return `<div class="wrap"><header class="top"><h1>${Q.quiz ? '隨便考考我' : '複習'}</h1><p>第 ${Q.i + 1} 題，共 ${Q.list.length} 題</p></header>
      <div class="bar" aria-hidden="true"><i style="width:${(Q.i / Q.list.length) * 100}%"></i></div>
      <div class="card" style="${skin(x.b)}"><p class="card-b">《${esc(x.b.t)}》</p><h2 class="${own(x.b).trim()}">${esc(x.q)}</h2>${Q.open ? `<div class="card-a">${esc(x.a) || '（沒有寫答案）'}</div>` : '<button class="btn" type="button" data-do="open">看答案</button>'}</div>
      ${Q.open ? '<div class="two"><button class="btn line" type="button" data-do="grade" data-v="0">忘了</button><button class="btn" type="button" data-do="grade" data-v="1">記得</button></div>' : ''}
      <div class="btns"><button class="btn line small" type="button" data-do="quit">先到這裡</button></div></div>`;
  }
  const done = Q;
  Q = null;
  const n = due().length;
  const total = Object.keys(S.card).filter(cardOf).length;
  const next = Object.entries(S.card).filter(([k, c]) => cardOf(k) && c.due > ymd()).map(([, c]) => c.due).sort()[0];
  const miss = done ? [...new Set(done.miss.map((x) => x.b))] : [];
  return `<div class="wrap"><header class="top"><h1>複習</h1>${total ? `<p>共 ${total} 題</p>` : ''}</header>
    ${done ? `<p class="say" style="padding-top:4px">${done.list.length} 題裡，你記得 ${done.ok} 題。</p>${miss.length ? `<section class="sec" style="padding-top:14px"><h2>這幾本再翻一下</h2>${miss.map((b) => row(b)).join('')}</section>` : ''}` : ''}
    ${n ? `<p class="hint">今天有 ${n} 題。先在心裡回答，再看答案。</p><div class="btns"><button class="btn grow" type="button" data-do="startdue">開始複習</button></div>`
      : total ? `<p class="hint">${done ? '' : '今天沒有要複習的題目。'}${next ? `下一次是 ${md(next)}。` : ''}</p>`
        : '<p class="hint">看完一本書，在第三頁最下面蓋章，那本的題目就會自動排進來。隔幾天問一次，比一直重看記得更久。</p>'}
    <section class="sec"><h2>現在就想考</h2><p class="hint">不影響複習進度，想考幾次都可以。</p><div class="btns"><button class="btn line" type="button" data-do="quiz" data-v="all">從全部的書考 10 題</button>${BOOKS.some((b) => isRead(b.id)) ? '<button class="btn line" type="button" data-do="quiz" data-v="read">只考看過的</button>' : ''}</div></section></div>`;
}

/* ---------- 我的 ---------- */
const COUNTS = () => ({
  note: Object.keys(S.note).filter((id) => BY.has(id)).length,
  mark: Object.entries(S.mark).reduce((n, [id, a]) => n + (BY.has(id) ? a.length : 0), 0),
  fav: Object.keys(S.fav).filter((id) => BY.has(id)).length,
  todo: S.todo.filter((x) => BY.get(x.b)?.act[x.i]).length,
});
const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, n]) => `<button type="button" data-do="set" data-k="${k}" data-v="${v}" aria-pressed="${String(S.set[k]) === String(v)}">${n}</button>`).join('')}</div>`;
const sub = (title, body) => `<div class="wrap"><button class="back" type="button" data-do="back">${icon('back')}我的</button><header class="top"><h1>${title}</h1></header>${body}</div>`;
const logRows = () =>
  Object.entries(S.stamp)
    .filter(([id]) => BY.has(id))
    .sort((a, b) => (b[1].at(-1) > a[1].at(-1) ? 1 : -1))
    .map(([id, d], i) => `<li><span class="slot inked" style="${inked(BY.get(id))}" aria-hidden="true">${sealSmall(BY.get(id).c, isAlt(BY.get(id)))}</span><a class="${own(BY.get(id)).trim()}" href="#/b/${id}" data-book>${esc(BY.get(id).t)}</a><span class="date" style="--r:${[-4, 3, -2, 5, -5, 2][i % 6]}deg">${roc(d.at(-1))}</span></li>`)
    .join('');

const ME = {
  '': () => {
    const n = Object.keys(S.stamp).filter((id) => BY.has(id)).length;
    const c = COUNTS();
    const list = collected();
    return `<div class="wrap"><header class="top"><h1>我的</h1><p>看完 ${n} 本，還有 ${BOOKS.length - n} 本</p></header>
      ${cardFace(nowCard(list), list)}
      <div class="btns"><a class="btn line small grow" href="#/me/card">${n ? '看全部的卡和給自己的話' : '集點卡怎麼玩'}</a></div>
      ${canSave ? '' : '<div class="note"><p>這個瀏覽器不能存紀錄，關掉後筆記和蓋章會消失。請改用一般模式，或放到手機桌面使用。</p></div>'}
      <section class="sec"><h2>我留下的東西</h2><nav class="menu"><a href="#/me/log">看完的書<span>${n}</span></a><a href="#/me/note">寫過的筆記<span>${c.note}</span></a><a href="#/me/mark">畫線的重點<span>${c.mark}</span></a><a href="#/me/fav">收藏的書<span>${c.fav}</span></a><a href="#/me/todo">想試的事<span>${c.todo}</span></a></nav></section>
      <section class="sec"><h2>加一本自己的書</h2><p class="hint">把讀書小卡或整理好的重點貼進來，就會變成書庫裡的一本。</p><div class="btns"><a class="btn small" href="#/me/add">加一本書</a></div></section>
      <section class="sec"><h2>看書的設定</h2>
        <div class="opt"><p>字的大小</p>${seg('fs', [[0.94, '小'], [1, '標準'], [1.15, '大'], [1.32, '特大']])}</div>
        <div class="opt"><p>畫面</p>${seg('theme', [['auto', '跟著手機'], ['light', '淺色'], ['dark', '深色']])}</div></section>
      <section class="sec"><h2>其他</h2><nav class="menu"><a href="#/me/backup">備份和還原</a><a href="#/me/help">放到手機桌面</a><a href="#/me/about">關於這個 APP</a></nav></section></div>`;
  },
  card: () => sub('集點卡', viewCard()),
  log: () => sub('看完的書', `<ul class="log">${logRows() || '<li><p>還沒有看完的書。看到第三頁最下面，就可以蓋章。</p></li>'}</ul>`),
  note: () => {
    const list = Object.entries(S.note).filter(([id]) => BY.has(id)).sort((a, b) => b[1].at - a[1].at);
    return sub('寫過的筆記', list.length ? list.map(([id, n]) => `<div class="quote"><p>${esc(n.t)}</p><a href="#/b/${id}/3">《${esc(BY.get(id).t)}》</a></div>`).join('') : '<p class="hint">還沒有筆記。每本書的第三頁都有「我會用在」，寫了就會自動存下來。</p>');
  },
  mark: () => {
    const list = Object.entries(S.mark).filter(([id, a]) => BY.has(id) && a.length);
    const at = (b, k) => (k[0] === 't' ? b.top : b.pts)[+k.slice(1)];
    return sub('畫線的重點', list.length ? list.map(([id, a]) => {
      const b = BY.get(id);
      return `<div class="quote">${a.map((k) => at(b, k)).filter(Boolean).map((x) => `<p><b>${esc(x.t)}</b>${x.d ? `\n${esc(x.d)}` : ''}</p>`).join('')}<a href="#/b/${id}/2">《${esc(b.t)}》</a></div>`;
    }).join('') : '<p class="hint">還沒有畫線。看重點的時候，點右邊的鉛筆就可以畫。</p>');
  },
  fav: () => {
    const list = Object.entries(S.fav).filter(([id]) => BY.has(id)).sort((a, b) => b[1] - a[1]);
    return sub('收藏的書', list.length ? list.map(([id]) => row(BY.get(id))).join('') : '<p class="hint">還沒有收藏。打開一本書，點右上角的緞帶就會收進來。</p>');
  },
  todo: () => {
    const all = S.todo.map((x, k) => ({ ...x, k })).filter((x) => BY.get(x.b)?.act[x.i]);
    const open = all.filter((x) => !x.done);
    const done = all.filter((x) => x.done).sort((a, b) => b.done - a.done);
    return sub('想試的事', `${open.length ? open.map(doRow).join('') : '<p class="hint">現在沒有正在試的事。每本書的第三頁都有「馬上可以做」，點「我要試」就會放進來。</p>'}
      ${done.length ? `<section class="sec"><h2>做到了 ${done.length} 件</h2>${done.map((x) => `<div class="quote"><p>${esc(BY.get(x.b).act[x.i].t)}</p><a href="#/b/${x.b}/3">《${esc(BY.get(x.b).t)}》，${md(ymd(new Date(x.done)))}</a></div>`).join('')}</section>` : ''}`);
  },
  add: ({ c: id }) => {
    const b = id && S.mine.find((x) => x.id === id);
    return sub(b ? '修改這本書' : '加一本自己的書', `
      <p class="hint">可以直接貼以前做的讀書小卡，用【】分段就看得懂。</p>
      <label class="lab" for="own-text">貼上內容</label>
      <textarea id="own-text" rows="12" data-id="${b ? b.id : ''}" placeholder="《書名》作者&#10;【一句話】……&#10;【重點】&#10;標題｜說明&#10;標題｜說明&#10;【可以做】&#10;【考自己】&#10;【答案】">${esc(b?.raw)}</textarea>
      <p class="found hint" id="own-found" aria-live="polite"></p>
      <div class="btns" style="padding-top:0"><button class="btn grow" type="button" data-do="addbook">存成一本書</button></div>
      <section class="sec"><h2>還沒有整理好的內容？</h2><p class="hint">複製下面的說明，貼給 Claude 並填上書名，再把回覆貼回來就可以。</p><div class="btns"><button class="btn line small" type="button" data-do="copyask">複製給 Claude 的說明</button></div></section>`);
  },
  backup: () => sub('備份和還原', `<div class="prose"><p>筆記、蓋章、收藏和自己加的書，只存在這支手機的這個瀏覽器裡。換手機、清除瀏覽資料之前，請先備份。</p></div>
      <div class="btns"><button class="btn grow" type="button" data-do="export">存一份備份檔</button></div>
      <section class="sec"><h2>從備份還原</h2><p class="hint">會和現在的紀錄合在一起，不會蓋掉。</p><div class="btns"><button class="btn line" type="button" data-do="pickfile">選擇備份檔</button></div><input id="file" type="file" accept=".json,application/json,text/plain" hidden></section>
      <section class="sec"><h2>全部清掉</h2><p class="hint">刪除這支手機上的筆記、蓋章和自己加的書。刪掉就找不回來。</p><div class="btns"><button class="btn warn small" type="button" data-do="wipe">清除所有紀錄</button></div></section>`),
  help: () => sub('放到手機桌面', `<div class="prose">
      <h2 style="margin-top:0">iPhone、iPad</h2><ol class="steps"><li>用 Safari 打開這個網頁。</li><li>點分享按鈕（方框加往上的箭頭）。新版 iPhone 要先點右下角的「⋯」。</li><li>往下找到「加入主畫面」，再點「加入」。</li></ol>
      <h2>Android 手機</h2>${installEvent ? '<p><button class="btn small" type="button" data-do="install">安裝到這支手機</button></p>' : '<ol class="steps"><li>用 Chrome 打開這個網頁。</li><li>點右上角的「⋮」。</li><li>選「安裝應用程式」或「加到主畫面」。</li></ol>'}
      <h2>從 LINE 打開的話</h2><p>LINE 裡面的瀏覽器不能加到桌面。請先點選單，選「用預設瀏覽器開啟」。</p>
      <h2>小提醒</h2><p>桌面版和瀏覽器的紀錄是分開的。放到桌面以後，請固定從桌面打開。如果之前已經有筆記，可以先備份，再到桌面版還原。</p><p>第一次從桌面打開時，請先連上網路。看到「書都存進手機了」的提示後，沒有網路也能看。</p>
      <h2>桌面的圖示還是舊的</h2><p>Android 通常過幾天會自己換。iPhone 加到桌面後圖示就固定了，要重新加一次：</p><ol class="steps"><li>從桌面打開舊的，到「備份和還原」存一份備份檔。</li><li>用 Safari 打開這個網頁，重新「加入主畫面」。</li><li>打開新的，到「備份和還原」選剛剛的備份檔。</li><li>確認章和筆記都在，再刪掉舊的。備份檔先留著。</li></ol></div>`),
  about: () => sub('關於這個 APP', `<div class="prose"><p>${DATA.books.length} 本心理勵志和商業書，每本整理成三頁：精華、重點、用起來。</p>
      <h2>重點怎麼來的</h2><p>參考書評、作者訪談和公開的介紹文章，用自己的話整理，不是原書文字，也不能代替原書。每本第三頁最下面有參考資料的連結。</p><p>書名、作者譯名和出版社以台灣常見的版本為主。同一本書可能有好幾個版本，買書前請再確認。</p>
      <h2>健康、心理和投資</h2><p>這些內容只是讀書重點，不是醫療、心理治療或投資建議。身心不舒服請找專業人員，也可以打 1925 安心專線。</p>
      <h2>你的資料</h2><p>這個 APP 沒有帳號，也不會收集資料。筆記和紀錄只留在這支手機。</p>
      <h2>字型</h2><p>書名使用 Noto Serif TC，只取用得到的字，依 <a href="fonts/OFL.txt" target="_blank" rel="noopener" style="text-decoration:underline;text-underline-offset:4px">SIL Open Font License 1.1</a> 授權。</p>
      <p class="hint" style="padding-top:18px">內容更新日期 2026/12/23，版本 ${VERSION}</p></div>`),
};
const viewMe = (r) => (ME[r.b || ''] || ME[''])(r);

/* 把貼上的文字拆成一本書 */
function parseOwn(raw) {
  const secs = [];
  let cur = { n: '', l: [] };
  secs.push(cur);
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^[\s#*]*【\s*([^】]+?)\s*】[*\s]*(.*)$/);
    if (m) {
      cur = { n: m[1], l: [] };
      secs.push(cur);
      if (m[2].trim()) cur.l.push(m[2].trim());
    } else if (line.trim()) cur.l.push(line.trim());
  }
  const strip = (s) => s.replace(/^(?:[-•・*▪●○◆]\s*|[（(]?\d{1,2}[.、)）]\s*|[①-⑳]\s*|(?:Q|A|答|問)\d{0,2}[.：:、]\s*)/, '').replace(/\*\*/g, '').trim();
  const pick = (re) => secs.find((s) => s.n && re.test(s.n));
  const lines = (re) => (pick(re)?.l || []).map(strip).filter(Boolean);
  const item = (s) => {
    const m = s.match(/^(.{1,28}?)(?:｜|：|:|——|—| - )\s*(.+)$/);
    return m ? { t: m[1].trim(), d: m[2].trim() } : { t: s, d: '' };
  };
  const b = { t: '', w: '', one: '', y: '', f: '', note: '', mine: '', top: [], pts: [], act: [], qa: [] };
  const head = secs[0].l;
  const title = raw.match(/《([^》\n]{1,60})》[ \t]*([^\n【]*)/);
  if (title) {
    b.t = title[1].trim();
    b.w = title[2].replace(/^[\s／/｜|，,：:]*(?:作者[：:])?\s*/, '').trim().slice(0, 60);
  } else {
    b.t = (lines(/書名/)[0] || strip(head[0] || '')).slice(0, 60);
  }
  if (!b.w) b.w = lines(/作者/)[0] || '';
  b.one = lines(/一句話|核心/).join('');
  b.y = lines(/談什麼|簡介|背景|介紹/).join('\n');
  b.f = lines(/適合/).join('\n');
  b.pts = lines(/重點|觀念|精華|筆記/).map(item);
  b.act = lines(/工具|可以做|行動|練習|步驟/).map(item);
  b.note = lines(/評價|留意|批評|限制|提醒/).join('\n');
  b.mine = lines(/我會用|用在/).join('\n');
  const q = lines(/考自己|考考|題目|問題/);
  const a = lines(/答案|解答/);
  b.qa = q.map((x, i) => ({ q: x, a: a[i] || '' }));
  if (secs.length === 1) {
    const rest = head.slice(1).map(strip).filter((s) => !s.includes(`《${b.t}》`));
    b.one = rest[0] || '';
    b.pts = rest.slice(1).map(item);
  }
  return b;
}
const ASK = `請幫我整理一本書：《　　》
先上網查資料，確認內容正確，用你自己的話寫，不要抄原文。請用繁體中文，照下面的格式輸出，不要加其他說明：

《書名》作者
【一句話】整本書最重要的一句
【在談什麼】兩三句介紹
【適合誰】一句
【重點】8 到 12 行，每行一個，格式是「標題｜說明」
【可以做】3 行，格式是「標題｜怎麼做」
【留意】這本書的限制或批評
【考自己】3 行，每行一題
【答案】3 行，照題目的順序`;

/* 兩份紀錄合在一起 */
function merge(a, b) {
  const o = tidy(structuredClone(a));
  for (const [id, d] of Object.entries(b.stamp)) o.stamp[id] = [...new Set([...(o.stamp[id] || []), ...d])].sort();
  for (const [id, t] of Object.entries(b.fav)) o.fav[id] = Math.max(o.fav[id] || 0, +t || 0);
  for (const [id, n] of Object.entries(b.note)) if (!o.note[id] || (n.at || 0) > (o.note[id].at || 0)) o.note[id] = n;
  for (const [id, m] of Object.entries(b.mark)) o.mark[id] = [...new Set([...(o.mark[id] || []), ...m])];
  for (const [id, s] of Object.entries(b.seen)) o.seen[id] = [0, 1, 2].map((i) => Math.max(o.seen[id]?.[i] || 0, s[i] || 0));
  for (const [k, c] of Object.entries(b.card)) if (!o.card[k] || (c.x || 0) > (o.card[k].x || 0)) o.card[k] = c;
  for (const t of b.todo) {
    const same = o.todo.find((x) => x.b === t.b && x.i === t.i);
    if (!same) o.todo.push(t);
    else same.done ||= t.done;
  }
  for (const m of b.mine) {
    const i = o.mine.findIndex((x) => x.id === m.id);
    if (i < 0) o.mine.push(m);
    else if ((m.at || 0) > (o.mine[i].at || 0)) o.mine[i] = m;
  }
  if ((b.last?.at || 0) > (o.last?.at || 0)) o.last = b.last;
  return o;
}

/* ---------- 換頁 ---------- */
const VIEWS = { '': viewHome, shelf: viewShelf, s: viewSituation, flip: viewFlip, review: viewReview, me: viewMe, b: viewReader };
const TABS = [['', '首頁', 'home'], ['shelf', '書庫', 'shelf'], ['review', '複習', 'review'], ['me', '我的', 'me']];
const route = () => {
  let h = location.hash.replace(/^#\/?/, '');
  try {
    h = decodeURIComponent(h);
  } catch {}
  const [a = '', b = '', c = ''] = h.split('/');
  return { a: VIEWS[a] ? a : '', b, c };
};
const keyOf = (r) => (r.a === 'b' ? `b/${r.b}` : [r.a, r.b, r.c].filter(Boolean).join('/'));
const scrollAt = {};
const rowAt = {};
let trail = [];
let cur = null;
let opener = null;

function render() {
  if (dlg.open) {
    afterBox = null;
    dlg.close();
  }
  R?.ro?.disconnect();
  R = null;
  reel?.stop();
  reel = null;
  const r = route();
  cur = keyOf(r);
  document.body.classList.toggle('reading', r.a === 'b' && BY.has(r.b));
  document.body.classList.toggle('flipping', r.a === 'flip');
  view.innerHTML = VIEWS[r.a](r);
  drawTabs(r);
  const b = r.a === 'b' && BY.get(r.b);
  const h1 = $('h1', view)?.textContent;
  document.title = b ? `${b.t}｜口袋圖書館` : r.a && h1 ? `${h1}｜口袋圖書館` : '口袋圖書館';
  if (b) startReader(r);
  else startHome();
  tint(b);
  $$('[data-row]').forEach((el) => {
    if (rowAt[el.dataset.row]) el.scrollLeft = rowAt[el.dataset.row]; // 沒滑過的不用設，設了會害整頁提早排版
    el.addEventListener('scroll', () => (rowAt[el.dataset.row] = el.scrollLeft), { passive: true });
  });
  if (r.a === 'flip') {
    const f = $('.flip');
    f.scrollTop = scrollAt.flip || 0;
    f.addEventListener('scroll', () => (scrollAt.flip = f.scrollTop), { passive: true });
  }
  if (r.a === 'me' && r.b === 'add') ownPreview();
  scrollTo({ top: r.a !== 'flip' && r.a !== 'b' && (!r.b || r.a === 's') ? scrollAt[cur] || 0 : 0, behavior: 'instant' });
}
function drawTabs(r) {
  const n = due().length;
  tabs.hidden = r.a === 'b' && BY.has(r.b);
  const on = r.a === 's' || r.a === 'flip' ? '' : r.a;
  tabs.innerHTML = TABS.map(([k, name, i]) => `<a href="#/${k}" data-tab="${k}"${on === k ? ' aria-current="page"' : ''}>${icon(i)}<span>${name}</span>${k === 'review' && n ? `<em aria-label="${n} 題要複習">${n > 99 ? '99+' : n}</em>` : ''}</a>`).join('');
}
function tint(b) {
  const css = getComputedStyle(document.documentElement);
  $('meta[name=theme-color]').content = b ? look(b).g : css.getPropertyValue('--bg').trim();
}
addEventListener('scroll', () => {
  if (cur !== null && !document.body.classList.contains('reading')) scrollAt[cur] = scrollY;
}, { passive: true });

function go() {
  const k = keyOf(route());
  if (trail.at(-2) === k) trail.pop();
  else if (trail.at(-1) !== k) trail.push(k);
  // 打開時封面變成書裡的橫幅；回首頁時，橫幅變回架上的封面
  const back = !k && R?.p === 0 && R.id === stop.id && R.kids[0].scrollTop < 60 && $('.band');
  const from = opener?.isConnected && k.startsWith('b/') ? opener : back || null;
  opener = null;
  if (from && document.startViewTransition) {
    from.style.viewTransitionName = 'book';
    let to;
    const vt = document.startViewTransition(() => {
      from.style.viewTransitionName = '';
      render();
      to = R ? R.p === 0 && $('.band') : reel?.front();
      if (to) to.style.viewTransitionName = 'book';
    });
    vt.finished.finally(() => to && (to.style.viewTransitionName = ''));
  } else render();
  view.focus({ preventScroll: true });
}
addEventListener('hashchange', go);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* ---------- 每個按鈕做的事 ---------- */
const armed = new WeakMap();
function twice(el, ask) { // 危險的動作要按兩次
  if (armed.has(el)) return true;
  const old = el.textContent;
  el.textContent = ask;
  armed.set(el, setTimeout(() => {
    armed.delete(el);
    el.textContent = old;
  }, 5000));
  return false;
}
async function copy(text, ok) {
  try {
    await navigator.clipboard.writeText(text);
    toast(ok);
  } catch {
    toast('沒辦法複製，請長按文字自己選取。');
  }
}
// 拿掉今天的章。before 是蓋章之前的複習進度
function unstamp(id, before) {
  const t = ymd();
  S.stamp[id] = (S.stamp[id] || []).filter((d) => d !== t);
  if (!S.stamp[id].length) delete S.stamp[id];
  if (before) S.card = before;
  else if (!S.stamp[id]) for (const k of Object.keys(S.card)) if (k.startsWith(`${id}#`)) delete S.card[k];
  save();
  if (R?.id === id) $('#pocket').outerHTML = pocket(BY.get(id));
  else render();
}
const DO = {
  toast() {
    $('#toast').classList.remove('show');
    toastDo?.();
  },
  back() {
    if (trail.length > 1) history.back();
    else location.replace(route().a === 'me' ? '#/me' : route().a === 's' ? '#/' : '#/shelf');
  },
  reroll() {
    const b = dayBook(true);
    reel.spin(b.id);
  },
  step: (el) => reel.go(+el.dataset.v),
  home() {
    scrollAt[''] = 0;
    if (trail.at(-2) === '') history.back();
    else location.hash = '#/';
  },
  theme(el) {
    Object.assign(F, { theme: el.dataset.c, side: '', st: '', q: '' });
    scrollAt.shelf = 0;
    if (route().a === 'shelf') render();
    else location.hash = '#/shelf';
  },
  filter(el) {
    const { k, v } = el.dataset;
    if (k === 'list') F.list = !F.list;
    else if (k === 'side') Object.assign(F, { side: v, theme: '' });
    else F[k] = F[k] === v ? '' : v;
    const box = $('#filters');
    const x = box.scrollLeft;
    box.innerHTML = filters();
    box.scrollLeft = x;
    $(`[data-k="${k}"][data-v="${v}"]`, box)?.focus({ preventScroll: true });
    refreshHits();
  },
  everywhere() {
    Object.assign(F, { theme: '', side: '', st: '' });
    $('#filters').innerHTML = filters();
    refreshHits();
  },
  clearq() {
    F.q = '';
    const q = $('#q');
    q.value = '';
    q.focus();
    $('.find-x').hidden = true;
    refreshHits();
  },
  page: (el) => toPage(+el.dataset.p),
  fav(el) {
    const { id } = el.dataset;
    const on = !isFav(id);
    if (on) S.fav[id] = Date.now();
    else delete S.fav[id];
    save();
    el.setAttribute('aria-pressed', on);
    if (el.classList.contains('btn')) el.textContent = on ? '已收藏' : '收藏';
    toast(on ? '收藏好了' : '取消收藏');
  },
  mark(el) {
    const { id, k } = el.dataset;
    const a = (S.mark[id] ||= []);
    const i = a.indexOf(k);
    if (i < 0) a.push(k);
    else a.splice(i, 1);
    if (!a.length) delete S.mark[id];
    save();
    el.setAttribute('aria-pressed', i < 0);
    el.closest('.pt').classList.toggle('on', i < 0);
  },
  try(el) {
    const { id } = el.dataset;
    const i = +el.dataset.i;
    const k = S.todo.findIndex((t) => t.b === id && t.i === i && !t.done);
    if (k < 0) S.todo.push({ b: id, i, at: Date.now(), done: 0 });
    else S.todo.splice(k, 1);
    save();
    el.setAttribute('aria-pressed', k < 0);
    el.textContent = k < 0 ? '在試了' : '我要試';
    toast(k < 0 ? '放進首頁的「正在試的事」了' : '拿掉了');
  },
  done(el) {
    const x = S.todo[+el.dataset.k];
    if (!x) return;
    x.done = Date.now();
    save();
    render();
    toast('做到了！', '還沒', () => {
      x.done = 0;
      save();
      render();
    });
  },
  stamp(el) {
    const { id } = el.dataset;
    const b = BY.get(id);
    const t = ymd();
    const card = structuredClone(S.card);
    const had = new Set(reached().map((m) => m.k));
    if (!(S.stamp[id] ||= []).includes(t)) S.stamp[id].push(t);
    b.qa.forEach((_, i) => (S.card[`${id}#${i}`] ||= { x: 0, due: plus(t, 1) }));
    save();
    navigator.storage?.persist?.().catch(() => {});
    $('#pocket').outerHTML = pocket(b, true);
    $('#pocket').focus({ preventScroll: true });
    $('#pocket .pad').scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => navigator.vibrate?.(30), 420);
    const tell = () => S.stamp[id]?.includes(t) && toast('蓋好章了', '復原', () => unstamp(id, card));
    const got = reached().filter((m) => !had.has(m.k));
    if (got.length) setTimeout(() => cheer(got, tell), 1700);
    else tell();
  },
  unstamp(el) {
    unstamp(el.dataset.id);
    toast('拿掉了');
  },
  peek(el) {
    const b = BY.get(el.dataset.id);
    const d = S.stamp[b.id];
    openBox(`<div class="stage"><div class="peek">${seal(b, d[0])}<h2 class="${own(b).trim()}">${esc(b.t)}</h2><p>${esc(b.w)}</p>${d.length > 1 ? `<p>看過 ${d.length} 次，最近是 ${roc(d.at(-1))}</p>` : ''}</div>
      <div class="btns"><a class="btn grow" href="#/b/${b.id}">翻開這本</a><button class="btn line" type="button" data-do="closebox" autofocus>關掉</button></div></div>`, b.t);
  },
  turn(el) {
    const on = flip(el.previousElementSibling);
    $('span', el).textContent = on ? '翻回正面' : '翻面看那段話';
  },
  closebox: () => dlg.close(),
  async share(el) {
    const b = BY.get(el.dataset.id);
    const url = b.own ? '' : `${location.origin}${location.pathname}#/b/${b.id}`;
    const text = `《${b.t}》${b.w}\n${b.one}\n\n${(b.top.length ? b.top : b.pts.slice(0, 3)).map((x) => `・${x.t}`).join('\n')}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: b.t, text, ...(url && { url }) });
      } catch (e) {
        if (e.name !== 'AbortError') copy(`${text}\n\n${url}`, '複製好了，可以貼給朋友');
      }
    } else copy(`${text}\n\n${url}`, '複製好了，可以貼給朋友');
  },
  startdue() {
    Q = { list: shuffle(due().map(cardOf)).slice(0, 20), i: 0, open: false, ok: 0, miss: [], quiz: false };
    render();
  },
  quiz(el) {
    const pool = BOOKS.filter((b) => b.qa.length && (el.dataset.v === 'all' || isRead(b.id)));
    Q = { list: shuffle(pool.flatMap((b) => b.qa.map((_, i) => cardOf(`${b.id}#${i}`)))).slice(0, 10), i: 0, open: false, ok: 0, miss: [], quiz: true };
    render();
  },
  open() {
    Q.open = true;
    render();
    $('.two .btn:last-child')?.focus({ preventScroll: true });
  },
  grade(el) {
    const x = Q.list[Q.i];
    const ok = el.dataset.v === '1';
    if (ok) Q.ok++;
    else Q.miss.push(x);
    if (!Q.quiz && S.card[x.k]) {
      const c = S.card[x.k];
      c.x = ok ? Math.min((c.x || 0) + 1, GAPS.length - 1) : 0;
      c.due = plus(ymd(), GAPS[c.x]);
      save();
    }
    Q.i++;
    Q.open = false;
    scrollTo(0, 0);
    render();
  },
  quit() {
    Q = Q.i ? { ...Q, list: Q.list.slice(0, Q.i) } : null;
    render();
  },
  set(el) {
    const { k, v } = el.dataset;
    S.set[k] = k === 'theme' ? v : +v;
    saveNow();
    applySet();
    $$(`[data-do="set"][data-k="${k}"]`).forEach((b) => b.setAttribute('aria-pressed', b === el));
  },
  tip(el) {
    S.tip[el.dataset.k] = 1;
    save();
    render();
  },
  async install() {
    if (!installEvent) return;
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    installEvent = null;
    if (outcome === 'accepted') toast('安裝好了，之後從桌面打開');
    render();
  },
  copyask: () => copy(ASK, '複製好了，貼給 Claude 並填上書名'),
  addbook() {
    const el = $('#own-text');
    const x = parseOwn(el.value);
    if (!x.t || !(x.one || x.pts.length)) return toast('至少要有書名，和一句話或重點。');
    const old = S.mine.find((m) => m.id === el.dataset.id);
    const { mine, ...rest } = x;
    const b = tidyOwn({ ...rest, id: old?.id || `my-${Date.now().toString(36)}`, raw: el.value, at: Date.now() });
    if (old) S.mine[S.mine.indexOf(old)] = b;
    else S.mine.push(b);
    if (mine && !S.note[b.id]) S.note[b.id] = { t: mine, at: Date.now() };
    saveNow();
    reindex();
    toast(old ? '改好了' : '放進書庫了');
    if (old) history.back();
    else location.replace(`#/b/${b.id}`);
  },
  delbook(el) {
    if (!twice(el, '再按一次，確定刪除')) return;
    const { id } = el.dataset;
    S.mine = S.mine.filter((m) => m.id !== id);
    for (const k of ['stamp', 'fav', 'note', 'mark', 'seen']) delete S[k][id];
    S.todo = S.todo.filter((t) => t.b !== id);
    for (const k of Object.keys(S.card)) if (k.startsWith(`${id}#`)) delete S.card[k];
    if (S.last?.id === id) S.last = null;
    saveNow();
    reindex();
    location.replace('#/shelf');
    toast('刪除了');
  },
  async export() {
    saveTimer && saveNow();
    const name = `口袋圖書館備份-${ymd()}.json`;
    const file = new File([JSON.stringify({ app: 'pocket-library', at: Date.now(), data: S })], name, { type: 'application/json' });
    if (isIOS && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast('備份檔存好了');
  },
  pickfile: () => $('#file').click(),
  wipe(el) {
    if (!twice(el, '再按一次，確定全部清除')) return;
    const { set } = S;
    S = { ...blank(), set };
    saveNow();
    reindex();
    Q = null;
    render();
    toast('清除好了');
  },
};

async function restore(file) {
  try {
    const j = JSON.parse(await file.text());
    if (j?.app !== 'pocket-library' || !isObj(j.data)) throw 0;
    S = merge(S, tidy(j.data));
    saveNow();
    reindex();
    render();
    toast('還原好了，已經和現在的紀錄合在一起');
  } catch {
    toast('這不是口袋圖書館的備份檔。');
  }
}
function refreshHits() {
  $('#hits').innerHTML = hits();
  $$('[data-row]').forEach((el) => el.addEventListener('scroll', () => (rowAt[el.dataset.row] = el.scrollLeft), { passive: true }));
}
function ownPreview() {
  const el = $('#own-text');
  const out = $('#own-found');
  if (!el.value.trim()) return (out.textContent = '');
  const x = parseOwn(el.value);
  const got = [x.one && '一句話', x.pts.length && `${x.pts.length} 個重點`, x.act.length && `${x.act.length} 件可以做的事`, x.qa.length && `${x.qa.length} 題`, x.note && '留意事項', x.mine && '我會用在'].filter(Boolean);
  out.textContent = `書名：${x.t || '（找不到，請用《》框起來）'}${x.w ? `，作者：${x.w}` : ''}。${got.length ? `找到${got.join('、')}。` : '還沒找到重點，請用【重點】分段。'}`;
}
function applySet() {
  const dark = S.set.theme === 'dark' || (S.set.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--fs', +S.set.fs || 1);
  tint(R && BY.get(R.id));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySet);

document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-do]');
  if (act) {
    if (act.tagName === 'A') e.preventDefault();
    return DO[act.dataset.do]?.(act);
  }
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  hit = a.dataset.hit || '';
  if (a.dataset.book !== undefined && !hit) opener = $('.mini', a) || (a.id === 'open' ? reel?.front() : a.matches('.spine') ? a : null);
  if (a.dataset.tab !== undefined) {
    if (a.dataset.tab === 'shelf') Object.assign(F, { theme: '' });
    if (a.getAttribute('href') === (location.hash || '#/')) { // 已經在這一頁，就回到最上面
      e.preventDefault();
      scrollAt[cur] = 0;
      render();
    }
  }
});
let typing;
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'q') {
    F.q = el.value;
    $('.find-x').hidden = !el.value;
    clearTimeout(typing);
    typing = setTimeout(refreshHits, 120);
  } else if (el.dataset.note) {
    const id = el.dataset.note;
    if (el.value.trim()) S.note[id] = { t: el.value, at: Date.now() };
    else delete S.note[id];
    save();
    $('#saved').textContent = canSave ? '存好了，只存在這支手機' : '這個瀏覽器不能存筆記';
  } else if (el.id === 'own-text') ownPreview();
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'file' && e.target.files[0]) restore(e.target.files[0]);
});
document.addEventListener('submit', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
  if (dlg.open) return; // 小視窗開著的時候，按鍵只給小視窗用
  if (e.target.matches('input, textarea')) {
    if (e.key === 'Enter' && e.target.id === 'q') e.target.blur();
    return;
  }
  if (R && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) toPage(Math.max(0, Math.min(2, R.p + (e.key === 'ArrowRight' ? 1 : -1))));
  if (R && e.key === 'Escape') DO.back();
});

/* ---------- 離線與更新 ---------- */
function worker() {
  if (!('serviceWorker' in navigator) || !/^(https:|http:\/\/(localhost|127\.0\.0\.1))/.test(location.origin)) return;
  let asked = false;
  const offer = (w) => toast('有新的內容', '更新', () => {
    asked = true;
    w.postMessage('update');
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => asked && location.reload());
  // 第一次打開：整個書庫存好時說一聲，之後就能離線看
  if (!navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(() => toast('書都存進手機了，沒有網路也能看。'));
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
      });
    });
    let last = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - last < 36e5) return;
      last = Date.now();
      reg.update().catch(() => {});
    });
  }).catch(() => {});
}

/* ---------- 開始 ---------- */
async function boot() {
  try {
    const r = await fetch('books.json');
    if (!r.ok) throw 0;
    DATA = { ...DATA, ...(await r.json()) };
  } catch {
    view.innerHTML = '<div class="boot"><p>書還沒載入。請確認網路，再試一次。</p><p style="padding-top:14px"><button class="btn" type="button" id="again">再試一次</button></p></div>';
    $('#again').onclick = () => location.reload();
    return;
  }
  reindex();
  applySet();
  trail = [keyOf(route())];
  render();
  worker();
}
boot();
