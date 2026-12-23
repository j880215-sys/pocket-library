/* 首頁的書架：左右滑，轉到中間的那本會從書背翻成封面。
   滑動用手機本來的捲動，手感和慣性都一樣；這裡只負責照捲到的位置把書擺好。
   整座書庫首尾相接，所以準備三輪，停下來時再悄悄移回中間那一輪。 */
import { cover, back, look, spec } from './cover.js';

const FAR = 1100; // 眼睛離書架多遠
const REST = 14; // 停在中間時微微側著，看得到一點書背
const RAD = Math.PI / 180;
const wait = (fn, ms) => setTimeout(fn, ms);

export function startReel(box, { books, at, marks, onTurn, onOpen }) {
  const stage = box.querySelector('.reel-s');
  const rail = box.querySelector('.reel-t');
  const n = books.length;
  const bookAt = (k) => books[((k % n) + n) % n];
  const middle = (id) => n + Math.max(0, books.findIndex((b) => b.id === id)); // 這本在中間那一輪的第幾格
  let step = 90, px = 219, wide = 0, reach = 5;
  let live = new Map(); // 現在擺出來的書：第幾格 → 元素和尺寸
  let ghost = null; // 自己播動畫時的位置；null 表示照手指捲到的位置
  let goal = null, raf = 0, timer = 0, held = false, seen = null, turned = null;
  let auto = ''; // 正在自己播：enter 進場、spin 隨機換一本

  rail.innerHTML = '<i></i>'.repeat(n * 3);

  function measure() {
    const w = box.clientWidth;
    if (!w || w === wide) return false;
    const k = wide ? Math.round(where()) : middle(at);
    wide = w;
    const cw = Math.min(Math.max(128, w * 0.39), 172, innerHeight * 0.36);
    px = Math.round(cw * 1.44);
    step = Math.round(Math.min(118, Math.max(80, w * 0.24)));
    reach = Math.ceil((w - cw) / 2 / (px * 0.21)) + 1;
    box.style.setProperty('--px', `${px}px`);
    box.style.setProperty('--step', `${step}px`);
    for (const v of live.values()) v.el.remove();
    live.clear();
    jump(k);
    return true;
  }
  const where = () => ghost ?? rail.scrollLeft / step;
  function jump(k) {
    ghost = null;
    seen = null;
    rail.scrollLeft = k * step;
    draw();
  }

  function put(k) {
    const b = bookAt(k);
    const { H, W } = spec(b);
    const h = Math.round(px * H), t = Math.round(px * W), w = Math.round(h / 1.44);
    const el = document.createElement('div');
    el.className = `vol${marks(b)}`;
    el.style.cssText = look(b).style;
    el.innerHTML = `<div class="v-b" style="width:${w}px;height:${h}px"></div><div class="v-c" style="width:${w}px;height:${h}px;--u:${w / 100}px">${cover(b)}<i></i></div><div class="v-s" style="width:${t}px;height:${h}px">${back(b, px).html}<i></i></div>`;
    const [bk, front, spine] = el.children;
    const v = { b, el, bk, front, spine, dimF: front.lastChild, dimS: spine.lastChild, t, w, x0: 0, x1: 0 };
    stage.append(el);
    live.set(k, v);
    return v;
  }

  // 離中間越遠，書轉得越側面。走到一半時兩本都接近側面，旁邊的書才不會被擠出去又縮回來
  const angle = (q) => REST + (90 - REST) * (1 - (1 - q) ** 1.8);

  function draw() {
    const c = where();
    if (c === seen) return;
    seen = c;
    const lo = Math.floor(c) - reach, hi = Math.ceil(c) + reach, base = Math.floor(c), f = c - base;
    for (const [k, v] of live) if (k < lo || k > hi) { v.el.remove(); live.delete(k); }
    let x = 0, mid = 0;
    const row = [];
    for (let k = lo; k <= hi; k++) {
      const v = live.get(k) || put(k);
      const p = k - c, q = Math.min(1, Math.abs(p));
      const a = angle(q), s = Math.sin(a * RAD), o = Math.cos(a * RAD);
      const gap = 1 + 11 * (1 - q);
      const x0 = x + gap, hinge = x0 + v.t * s, x1 = hinge + v.w * o;
      x = x1 + gap;
      if (k === base) mid += ((x0 + x1) / 2) * (1 - f);
      if (k === base + 1) mid += ((x0 + x1) / 2) * f;
      row.push([v, p, q, a, s, x0, hinge, x1]);
    }
    for (const [v, p, q, a, s, x0, hinge, x1] of row) {
      const near = (1 - q) ** 2;
      const go = `perspective(${FAR}px) translate3d(${(hinge - mid).toFixed(2)}px,0,${(-46 * (1 - near)).toFixed(2)}px)`;
      v.x0 = x0 - mid + wide / 2;
      v.x1 = x1 - mid + wide / 2;
      v.el.style.zIndex = 900 - Math.round(Math.abs(p) * 20);
      v.spine.style.transform = `${go} rotateY(${(a - 90).toFixed(2)}deg)`;
      const side = Math.abs(p) < 2.2;
      v.front.style.visibility = side ? '' : 'hidden';
      v.bk.style.visibility = side && p > 0.5 ? '' : 'hidden';
      if (!side) continue;
      v.front.style.transform = `${go} rotateY(${a.toFixed(2)}deg)`;
      v.bk.style.transform = `${go} rotateY(${a.toFixed(2)}deg) translateZ(${-v.t}px)`;
      v.dimF.style.opacity = (0.62 * Math.max(0, s - Math.sin(REST * RAD)) ** 1.4).toFixed(3);
      v.dimS.style.opacity = (0.46 * (1 - s)).toFixed(3);
    }
    const now = Math.round(c);
    if (now !== turned) {
      turned = now;
      if (auto !== 'enter') onTurn(bookAt(now), auto);
    }
    clearTimeout(timer);
    timer = wait(rest, 130);
  }

  // 停下來了：移回中間那一輪，往哪邊都還有得滑
  function rest() {
    if (held || ghost !== null) return (timer = wait(rest, 130));
    const c = where();
    const k = Math.round(c);
    if (Math.abs(c - k) > 0.02) return glide(k, 220);
    const by = k < n ? n : k >= n * 2 ? -n : 0;
    if (by) {
      live = new Map([...live].map(([i, v]) => [i + by, v]));
      turned = k + by;
      seen = null;
      rail.scrollLeft = (k + by) * step;
    }
    goal = null;
  }

  const out = (x) => 1 - (1 - x) ** 3;
  function glide(to, ms = 420, path, why = '') {
    cancelAnimationFrame(raf);
    auto = why;
    const from = where();
    let t0 = 0;
    goal = to;
    const tick = (now) => {
      t0 ||= now; // 從第一格畫面開始算，手機剛開 APP 時比較慢，也不會少播一段
      const x = Math.min(1, (now - t0) / ms);
      if (x === 1) {
        jump(to);
        auto = '';
        return;
      }
      ghost = path ? path(x) : from + (to - from) * out(x);
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  // 手指或滑鼠接手：動畫停下來
  function take() {
    cancelAnimationFrame(raf);
    if (auto === 'enter') turned = null; // 進場時沒有通知外面，接手後補上
    auto = '';
  }
  // 手指碰到還在轉的書架，只是讓它停住，不算點
  let halted = 0;
  function grab() {
    held = true;
    if (ghost === null) return;
    halted = performance.now();
    take();
    jump(Math.round(ghost));
  }
  const drop = (e) => {
    if (!e.touches?.length) held = false;
  };
  rail.addEventListener('touchstart', grab, { passive: true });
  rail.addEventListener('touchend', drop, { passive: true });
  rail.addEventListener('touchcancel', drop, { passive: true });
  rail.addEventListener('scroll', () => ghost === null && requestAnimationFrame(draw), { passive: true });

  // 用滑鼠的話，也可以按住拖
  let drag = null;
  rail.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    take();
    drag = { x: e.clientX, from: where(), moved: false, last: e.clientX, v: 0 };
  });
  const move = (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
    if (!drag.moved) return;
    drag.v = drag.v * 0.6 + (drag.last - e.clientX) * 0.4;
    drag.last = e.clientX;
    ghost = drag.from + (drag.x - e.clientX) / step;
    draw();
  };
  const lift = () => {
    const d = drag;
    drag = null;
    if (d?.moved) {
      box.dataset.drag = 1; // 拖完放開時的那一下不算點
      wait(() => delete box.dataset.drag, 0);
      glide(Math.round(where() + (d.v * 7) / step));
    } else if (d && ghost !== null) glide(Math.round(ghost), 220);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', lift);

  rail.addEventListener('click', (e) => {
    if (box.dataset.drag || performance.now() - halted < 700) return;
    const x = e.clientX - box.getBoundingClientRect().left;
    const k = [...live].find(([, v]) => x >= v.x0 && x < v.x1)?.[0];
    if (k === undefined) return;
    if (k === Math.round(where()) && ghost === null) onOpen(live.get(k).b, live.get(k).front);
    else glide(k, 320 + 60 * Math.min(4, Math.abs(k - where())));
  });
  rail.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by) go(by);
    else if (e.key === 'Enter') onOpen(bookAt(Math.round(where())), live.get(Math.round(where())).front);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  const go = (by) => glide((goal ?? Math.round(where())) + by, 340);

  const ro = new ResizeObserver(measure);
  measure();
  ro.observe(box);

  return {
    go,
    front: () => live.get(Math.round(where()))?.front,
    // 打開 APP 時，整排書滑進來，今天這本轉到正面
    enter() {
      const to = Math.round(where()), far = 5;
      const path = (x) => to - far * (1 - x * x * (3 - 2 * x)) ** 2;
      auto = 'enter';
      ghost = path(0);
      draw();
      glide(to, 1500, path, 'enter');
    },
    // 隨機換一本：往前衝幾本，在最快的時候換到目標附近，再慢慢停
    spin(id) {
      const to = middle(id);
      const from = where();
      const cut = 0.36, run = 7, tail = 8.5;
      glide(to, 1250, (x) => (x < cut ? from + run * (x / cut) ** 2 : to - tail * (1 - out((x - cut) / (1 - cut)))), 'spin');
    },
    stop() {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro.disconnect();
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', lift);
    },
  };
}
