/* ui.js — tiny DOM kit: icons, modals, sheets, pickers */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  note: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  folderOpen: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1"/><path d="M3 18l2.5-7h16L19 18z"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="2"/><rect x="10" y="4" width="5" height="11" rx="2"/><rect x="17" y="4" width="4" height="7" rx="2"/>',
  canvas: '<rect x="3" y="3" width="7" height="6" rx="2"/><rect x="14" y="15" width="7" height="6" rx="2"/><path d="M10 6h3a3 3 0 0 1 3 3v6"/>',
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  menu: '<path d="M4 7h16M4 12h11M4 17h16"/>',
  dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  wand: '<path d="m15 4 5 5L9 20H4v-5z"/><path d="m13 6 5 5"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  rename: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  move: '<path d="M5 12h14M15 8l4 4-4 4"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  group: '<rect x="3" y="3" width="18" height="18" rx="4" stroke-dasharray="3 3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  flame: '<path d="M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3 1-3s0 2 2 2c0-4 2-8 2-8z"/>',
  alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>',
  quote: '<path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 17h.01"/>',
  bug: '<rect x="8" y="7" width="8" height="12" rx="4"/><path d="M12 7V4M4 13h4M16 13h4M5 8l3 2M19 8l-3 2M5 19l3-2M19 19l-3-2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-4 3 2 4-4 5 5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
};
function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24">${ICONS[name] || ''}</svg>`;
}
function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.icon); });
}
/* hyperscript: h('div.cls#id', {attrs, on:{}}, ...children) */
function h(sel, attrs, ...kids) {
  const m = sel.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
  const el = document.createElement((m && m[1]) || 'div');
  if (m && m[2]) m[2].replace(/([.#])([\w-]+)/g, (_, t, v) => { t === '.' ? el.classList.add(v) : (el.id = v); });
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [e, f] of Object.entries(v)) el.addEventListener(e, f);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'value') el.value = v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- layers ---------- */
const Layers = {
  stack: [],
  push(el, onClose) {
    const layer = { el, onClose };
    this.stack.push(layer);
    $('#layers').append(el);
    return () => this.close(layer);
  },
  close(layer = this.stack[this.stack.length - 1]) {
    if (!layer) return false;
    const i = this.stack.indexOf(layer);
    if (i < 0) return false;
    this.stack.splice(i, 1);
    layer.el.classList.add('closing');
    setTimeout(() => layer.el.remove(), 240);
    layer.onClose && layer.onClose();
    return true;
  },
  get open() { return this.stack.length > 0; },
};

function modal({ title, badge, body, actions, onClose, wide }) {
  const bd = h('div.bd');
  const box = h('div.modal', { style: wide ? { maxWidth: '640px' } : null },
    h('div.modal-h', badge ? h('div.badge', { html: badge }) : null, h('h3', title || '')),
    h('div.modal-b', body),
    actions && actions.length ? h('div.modal-f', actions.map(a => h('button.btn' + (a.kind ? '.' + a.kind : ''), {
      text: a.label, on: { click: () => { const r = a.onClick && a.onClick(); if (r !== false) close(); } }
    }))) : null);
  const layer = h('div.layer', bd, box);
  const close = Layers.push(layer, onClose);
  bd.addEventListener('click', close);
  hydrateIcons(layer);
  setTimeout(() => { const f = box.querySelector('[autofocus]'); if (f) { f.focus(); if (f.select && f.dataset.sel !== 'no') f.select(); } }, 60);
  return { el: box, close };
}

function sheet(title, items) {
  const bd = h('div.bd');
  const s = h('div.sheet', h('div.grab'), title ? h('h4', title) : null,
    items.filter(Boolean).map(it => h('button.sheet-item' + (it.danger ? '.danger' : ''), {
      on: { click: () => { close(); setTimeout(() => it.onClick(), 120); } }
    }, h('span', { 'data-icon': it.icon || 'chev' }), it.label)));
  const layer = h('div.layer.sheet-layer', bd, s);
  const close = Layers.push(layer);
  bd.addEventListener('click', close);
  hydrateIcons(layer);
}

function confirmBox(title, msg, okLabel = 'Delete', kind = 'danger') {
  return new Promise(res => {
    let done = false;
    modal({
      title, body: h('p', { style: { margin: 0, color: 'var(--dim)', lineHeight: 1.5 } }, msg),
      actions: [{ label: 'Cancel' }, { label: okLabel, kind, onClick: () => { done = true; res(true); } }],
      onClose: () => { if (!done) res(false); },
    });
  });
}

function promptBox(title, label, value = '', okLabel = 'Save') {
  return new Promise(res => {
    let done = false;
    const inp = h('input.inp', { value, autofocus: true, autocomplete: 'off' });
    const m = modal({
      title, body: h('div.fld', h('label', label), inp),
      actions: [{ label: 'Cancel' }, { label: okLabel, kind: 'primary', onClick: () => { done = true; res(inp.value.trim()); } }],
      onClose: () => { if (!done) res(null); },
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { done = true; res(inp.value.trim()); m.close(); } });
  });
}

function toast(msg, ms = 1800) {
  const t = h('div.toast', msg);
  $('#toasts').append(t);
  setTimeout(() => { t.style.transition = 'opacity .2s ease-out'; t.style.opacity = 0; setTimeout(() => t.remove(), 220); }, ms);
}

/* ---------- color picker ---------- */
const NEON = ['#ff2a55', '#ff5e3a', '#ff9f1c', '#ffc43d', '#f6ff4d', '#9dff3d', '#3dffa8', '#2ef2d0',
  '#38e8ff', '#3d8bff', '#6b5cff', '#b14cff', '#e84cff', '#ff4cc3', '#ffffff', '#a98089'];
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
}
function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [350, 100, 58];
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let hh = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60;
  }
  return [Math.round(hh), Math.round(s * 100), Math.round(l * 100)];
}
function colorPicker(initial, onChange) {
  let cur = initial || '#ff2a55';
  let [hh, ss, ll] = hexToHsl(cur);
  const prev = h('div.color-prev');
  const hex = h('input.inp', { value: cur, maxlength: 7, style: { fontFamily: 'var(--font-c)' } });
  const hue = h('input.range.hue', { type: 'range', min: 0, max: 360, value: hh });
  const lig = h('input.range', { type: 'range', min: 15, max: 92, value: ll });
  const sw = h('div.swatches', NEON.map(c => h('button.swatch', { style: { background: c, color: c }, 'data-c': c, on: { click: () => set(c, true) } })));
  function paint() {
    prev.style.background = cur; prev.style.color = cur; hex.value = cur;
    lig.style.background = `linear-gradient(90deg,#000,${hslToHex(hh, ss || 100, 50)},#fff)`;
    $$('.swatch', sw).forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === cur.toLowerCase()));
    onChange && onChange(cur);
  }
  function set(c, fromSwatch) { cur = c; if (fromSwatch) { [hh, ss, ll] = hexToHsl(c); hue.value = hh; lig.value = ll; } paint(); }
  hue.addEventListener('input', () => { hh = +hue.value; ss = ss < 20 ? 100 : ss; set(hslToHex(hh, ss, ll)); });
  lig.addEventListener('input', () => { ll = +lig.value; set(hslToHex(hh, ss, ll)); });
  hex.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(hex.value)) set(hex.value, true); });
  const el = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, sw, h('div.color-row', prev, hex), hue, lig);
  setTimeout(paint);
  el.value = () => cur;
  return el;
}

/* ---------- size slider 9–60 ---------- */
function sizeSlider(initial, onChange, min = 9, max = 60) {
  const num = h('span', String(initial));
  const r = h('input.range', { type: 'range', min, max, value: initial });
  const el = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    h('div.size-big', num, h('small', 'px')), r, h('div.size-scale', h('span', min), h('span', Math.round((min + max) / 2)), h('span', max)));
  r.addEventListener('input', () => { num.textContent = r.value; onChange && onChange(+r.value); });
  el.value = () => +r.value;
  return el;
}

/* ---------- font picker ---------- */
const FONT_CATS = [['all', 'All'], ['sans_serif', 'Sans and serif'], ['thick', 'Thick'], ['fancy', 'Fancy'], ['mono', 'Mono']];
function fontPicker(current, onPick, startCat = 'all') {
  let cat = startCat, q = '';
  const list = h('div.font-list');
  const search = h('input.inp', { placeholder: `Search ${window.SANCTUM_FONTS.length} fonts`, autocomplete: 'off' });
  const tabs = h('div.font-tabs', FONT_CATS.map(([k, l]) => h('button.chip' + (k === cat ? '.on' : ''), {
    text: l, on: { click: e => { cat = k; $$('.chip', tabs).forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on'); draw(); } }
  })));
  function draw() {
    list.innerHTML = '';
    window.SANCTUM_FONTS.filter(f => (cat === 'all' || f.cat === cat) && f.name.toLowerCase().includes(q)).forEach(f => {
      list.append(h('button.font-item' + (f.name === current ? '.on' : ''), {
        on: { click: e => { current = f.name; $$('.font-item', list).forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); onPick(f.name); } }
      }, h('span.fn', { style: { fontFamily: `'${f.name}'` } }, f.name), h('small', f.cat === 'sans_serif' ? 'text' : f.cat)));
    });
  }
  search.addEventListener('input', () => { q = search.value.toLowerCase(); draw(); });
  draw();
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, search, tabs, list);
}
function pickFont(title, current, startCat) {
  return new Promise(res => {
    let chosen = current, done = false;
    modal({
      title, badge: 'Aa', body: fontPicker(current, f => chosen = f, startCat),
      actions: [{ label: 'Cancel' }, { label: 'Use font', kind: 'primary', onClick: () => { done = true; res(chosen); } }],
      onClose: () => { if (!done) res(null); },
    });
  });
}
