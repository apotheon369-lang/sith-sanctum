/* canvas.js — infinite canvas, saved as JSON Canvas (.canvas, Obsidian compatible) */
'use strict';
const Canvas = (() => {
  const COLORS = { 1: '#e0122f', 2: '#e0703a', 3: '#e5b64b', 4: '#6fae84', 5: '#f0d5da', 6: '#a31c33' };
  const colorOf = c => !c ? null : COLORS[c] || c;
  const uid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-6);
  const template = () => JSON.stringify({
    nodes: [
      { id: uid(), type: 'text', text: '# Sanctum canvas\nDrag the background to pan, pinch to zoom.', x: -180, y: -120, width: 360, height: 150, color: '1' },
      { id: 'n2', type: 'text', text: 'Tap a card to select it.\nTap again to **edit**.', x: -120, y: 120, width: 260, height: 120, color: '6' },
    ], edges: [],
  }, null, '\t');

  function mount(view, src, onChange, opts = {}) {
    let data;
    try { data = JSON.parse(src.trim() || '{}'); } catch (e) { data = null; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {   // never draw over a file we can't read: the first edit would replace it
      view.innerHTML = ''; view.append(h('div.edit-empty', h('b', 'This canvas can\'t be read.'), h('br'), 'Nothing was changed. Open JSON above to fix it.'));
      return { destroy() {} };
    }
    data.nodes = data.nodes || []; data.edges = data.edges || [];
    const st = { x: 0, y: 0, z: 1, sel: null, selEdge: null, link: false, linkFrom: null };
    const vp = h('div.cv'), world = h('div.cv-world');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'cv-edges');
    svg.innerHTML = '<defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#a98089"/></marker></defs>';
    world.append(svg); vp.append(world);
    const hud = h('div.cv-hud'); const hint = h('div.cv-hint', { style: { display: 'none' } });
    vp.append(hud, hint);
    view.innerHTML = ''; view.append(vp);
    const save = () => onChange(JSON.stringify(data, null, '\t'));

    function fit() {
      const r = vp.getBoundingClientRect();
      if (!data.nodes.length) { st.x = r.width / 2; st.y = r.height / 2; st.z = 1; return apply(); }
      const xs = data.nodes.map(n => n.x), ys = data.nodes.map(n => n.y), xe = data.nodes.map(n => n.x + n.width), ye = data.nodes.map(n => n.y + n.height);
      const minX = Math.min(...xs), minY = Math.min(...ys), w = Math.max(...xe) - minX, hh = Math.max(...ye) - minY;
      st.z = Math.max(.2, Math.min(1.2, Math.min((r.width - 40) / w, (r.height - 140) / hh)));
      st.x = r.width / 2 - (minX + w / 2) * st.z; st.y = (r.height - 70) / 2 - (minY + hh / 2) * st.z;
      apply();
    }
    function apply() {
      world.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.z})`;
      const gs = 24 * st.z;
      vp.style.setProperty('--gs', gs + 'px'); vp.style.setProperty('--gx', st.x % gs + 'px'); vp.style.setProperty('--gy', st.y % gs + 'px');
      const z = $('.zoom', hud); if (z) z.textContent = Math.round(st.z * 100) + '%';
    }
    const side = (n, s) => s === 'top' ? [n.x + n.width / 2, n.y] : s === 'bottom' ? [n.x + n.width / 2, n.y + n.height] : s === 'left' ? [n.x, n.y + n.height / 2] : [n.x + n.width, n.y + n.height / 2];
    function bestSides(a, b) {
      const dx = (b.x + b.width / 2) - (a.x + a.width / 2), dy = (b.y + b.height / 2) - (a.y + a.height / 2);
      return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? ['right', 'left'] : ['left', 'right']) : (dy > 0 ? ['bottom', 'top'] : ['top', 'bottom']);
    }
    const dir = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
    function drawEdges() {
      $$('path:not(defs path)', svg).forEach(p => p.remove());
      const byId = Object.fromEntries(data.nodes.map(n => [n.id, n]));
      data.edges.forEach(e => {
        const a = byId[e.fromNode], b = byId[e.toNode]; if (!a || !b) return;
        const [fs, ts] = e.fromSide && e.toSide ? [e.fromSide, e.toSide] : bestSides(a, b);
        const [x1, y1] = side(a, fs), [x2, y2] = side(b, ts);
        const k = Math.max(40, Math.hypot(x2 - x1, y2 - y1) / 3);
        const d = `M${x1} ${y1} C${x1 + dir[fs][0] * k} ${y1 + dir[fs][1] * k} ${x2 + dir[ts][0] * k} ${y2 + dir[ts][1] * k} ${x2} ${y2}`;
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d); if (e.toEnd !== 'none') p.setAttribute('marker-end', 'url(#arr)');
        if (colorOf(e.color)) p.style.stroke = colorOf(e.color);
        if (st.selEdge === e.id) p.classList.add('sel');
        const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        hit.setAttribute('d', d); hit.setAttribute('class', 'hit'); hit.dataset.edge = e.id;
        svg.append(p, hit);
      });
    }
    function nodeBody(n) {
      if (n.type === 'text') return MD.enhance(h('div.md', { html: MD.render(n.text || '') }));
      if (n.type === 'file') {
        const t = opts.readFile ? opts.readFile(n.file) : null;
        return h('div', h('div', { style: { color: 'var(--dim)', fontSize: '12px', marginBottom: '6px' } }, n.file.replace(/\.md$/, '')),
          t == null ? h('div', { style: { color: 'var(--faint)' } }, 'Note not found') : MD.enhance(h('div.md', { html: MD.render(MD.splitFront(t).body.slice(0, 1500)) })));
      }
      if (n.type === 'link') return h('div', h('div', { html: icon('globe'), style: { width: '22px', height: '22px', color: 'var(--accent)' } }), h('div', { style: { wordBreak: 'break-all', marginTop: '6px', color: 'var(--txt)' } }, n.url));
      return h('div');
    }
    function drawNodes() {
      $$('.cv-node', world).forEach(n => n.remove());
      // groups first so they sit underneath
      [...data.nodes].sort((a, b) => (b.type === 'group') - (a.type === 'group')).forEach(n => {
        const el = h('div.cv-node' + (n.type === 'group' ? '.group' : '') + (st.sel === n.id ? '.sel' : '') + (st.linkFrom === n.id ? '.linking' : ''), {
          style: { left: n.x + 'px', top: n.y + 'px', width: n.width + 'px', height: n.height + 'px' }, 'data-id': n.id
        });
        if (colorOf(n.color)) el.style.setProperty('--nc', colorOf(n.color));
        if (n.type === 'group') el.append(h('div.nlabel', n.label || 'Group'));
        else el.append(h('div.nb', nodeBody(n)));
        el.append(h('div.rz'));
        world.append(el);
      });
    }
    function draw() { drawNodes(); drawEdges(); drawHud(); }
    function hudBtn(ic, title, fn, cls = '') { return h('button' + cls, { html: icon(ic), title, on: { click: fn } }); }
    function drawHud() {
      hud.innerHTML = '';
      const sel = data.nodes.find(n => n.id === st.sel);
      if (sel) {
        hud.append(
          hudBtn('edit', 'Edit', () => editNode(sel)),
          hudBtn('link', 'Connect', () => { st.link = true; st.linkFrom = sel.id; showHint('Tap another card to connect'); draw(); }, st.link ? '.on' : ''),
          hudBtn('palette', 'Color', () => colorNode(sel)),
          hudBtn('copy', 'Duplicate', () => { const c = { ...sel, id: uid(), x: sel.x + 30, y: sel.y + 30 }; data.nodes.push(c); st.sel = c.id; save(); draw(); }),
          hudBtn('trash', 'Delete', () => { data.nodes = data.nodes.filter(n => n !== sel); data.edges = data.edges.filter(e => e.fromNode !== sel.id && e.toNode !== sel.id); st.sel = null; save(); draw(); }, '.danger'),
          hudBtn('check', 'Done', () => { st.sel = null; st.link = false; st.linkFrom = null; hideHint(); draw(); }));
      } else if (st.selEdge) {
        const e = data.edges.find(x => x.id === st.selEdge);
        hud.append(
          hudBtn('palette', 'Color', () => colorEdge(e)),
          hudBtn('trash', 'Delete connection', () => { data.edges = data.edges.filter(x => x !== e); st.selEdge = null; save(); draw(); }, '.danger'),
          hudBtn('check', 'Done', () => { st.selEdge = null; draw(); }));
      } else {
        hud.append(
          hudBtn('plus', 'Text card', () => addNode({ type: 'text', text: '' }, true)),
          hudBtn('note', 'Note card', pickNote),
          hudBtn('globe', 'Link card', async () => { const u = await promptBox('Link card', 'URL', 'https://', 'Add'); if (u) addNode({ type: 'link', url: u, width: 280, height: 110 }); }),
          hudBtn('group', 'Group', async () => { const l = await promptBox('Group', 'Label', 'Group', 'Add'); if (l != null) addNode({ type: 'group', label: l, width: 520, height: 360 }); }),
          hudBtn('target', 'Fit to screen', fit),
          h('span.zoom', Math.round(st.z * 100) + '%'));
      }
    }
    let hintT;
    function showHint(t) { hint.textContent = t; hint.style.display = ''; clearTimeout(hintT); }
    function hideHint() { hint.style.display = 'none'; }
    function center() { const r = vp.getBoundingClientRect(); return [(r.width / 2 - st.x) / st.z, (r.height / 2 - 40 - st.y) / st.z]; }
    function addNode(n, edit) {
      const [cx, cy] = center();
      const node = Object.assign({ id: uid(), width: 280, height: 160 }, n);
      node.x = Math.round(cx - node.width / 2 + (Math.random() * 40 - 20)); node.y = Math.round(cy - node.height / 2 + (Math.random() * 40 - 20));
      data.nodes.push(node); st.sel = node.id; save(); draw();
      if (edit) editNode(node);
    }
    function pickNote() {
      const files = (opts.listNotes ? opts.listNotes() : []);
      if (!files.length) return toast('No notes yet');
      sheet('Add a note card', files.map(f => ({ icon: 'note', label: f.replace(/\.md$/, ''), onClick: () => addNode({ type: 'file', file: f, width: 320, height: 240 }) })));
    }
    function editNode(n) {
      if (n.type === 'group') return promptBox('Group label', 'Label', n.label || '').then(t => { if (t != null) { n.label = t; save(); draw(); } });
      if (n.type === 'link') return promptBox('Link', 'URL', n.url).then(t => { if (t) { n.url = t; save(); draw(); } });
      if (n.type === 'file') return opts.openFile && opts.openFile(n.file);
      const ta = h('textarea.inp', { value: n.text || '', autofocus: true, 'data-sel': 'no', style: { minHeight: '180px' } });
      modal({ title: 'Card', badge: icon('edit'), body: h('div.fld', h('label', 'Markdown'), ta),
        actions: [{ label: 'Cancel', onClick: () => { if (!n.text) { data.nodes = data.nodes.filter(x => x !== n); st.sel = null; draw(); } } },
          { label: 'Save', kind: 'primary', onClick: () => { n.text = ta.value; save(); draw(); } }] });
    }
    function colorChooser(cur, set) {
      const opts2 = [['', '#a98089'], ...Object.entries(COLORS)];
      const wrap = h('div.swatches', opts2.map(([k, c]) => h('button.swatch' + ((cur || '') === k ? '.on' : ''), { style: { background: c, color: c }, on: { click: () => { set(k); m.close(); } } })));
      const m = modal({ title: 'Color', body: wrap, actions: [{ label: 'Close' }] });
    }
    function colorNode(n) { colorChooser(n.color, k => { if (k) n.color = k; else delete n.color; save(); draw(); }); }
    function colorEdge(e) { colorChooser(e.color, k => { if (k) e.color = k; else delete e.color; save(); draw(); }); }

    /* ----- pointer handling: pan, pinch, drag, resize, tap ----- */
    const ptrs = new Map(); let g = null;
    const toWorld = (cx, cy) => { const r = vp.getBoundingClientRect(); return [(cx - r.left - st.x) / st.z, (cy - r.top - st.y) / st.z]; };
    vp.addEventListener('pointerdown', e => {
      if (e.target.closest('.cv-hud')) return;
      vp.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        g = { type: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: st.z, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, x: st.x, y: st.y };
        return;
      }
      const nodeEl = e.target.closest('.cv-node');
      const edgeHit = e.target.dataset && e.target.dataset.edge;
      if (nodeEl) {
        const n = data.nodes.find(x => x.id === nodeEl.dataset.id);
        const rz = e.target.classList.contains('rz');
        g = { type: rz ? 'resize' : 'node', n, el: nodeEl, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y, ow: n.width, oh: n.height, moved: false,
          kids: !rz && n.type === 'group' ? data.nodes.filter(k => k !== n && k.x >= n.x && k.y >= n.y && k.x + k.width <= n.x + n.width && k.y + k.height <= n.y + n.height).map(k => [k, k.x, k.y]) : [] };
      } else if (edgeHit) {
        g = { type: 'edge', id: edgeHit, sx: e.clientX, sy: e.clientY, moved: false };
      } else g = { type: 'pan', sx: e.clientX, sy: e.clientY, x: st.x, y: st.y, moved: false };
    });
    vp.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId) || !g) return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (g.type === 'pinch' && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const r = vp.getBoundingClientRect();
        const z = Math.max(.15, Math.min(3, g.z * d / g.d));
        const wx = (g.mx - r.left - g.x) / g.z, wy = (g.my - r.top - g.y) / g.z;
        st.z = z; st.x = mx - r.left - wx * z; st.y = my - r.top - wy * z; apply(); return;
      }
      const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
      if (Math.hypot(dx, dy) > 6) g.moved = true;
      if (!g.moved) return;
      if (g.type === 'pan') { st.x = g.x + dx; st.y = g.y + dy; apply(); }
      else if (g.type === 'node') {
        g.n.x = Math.round(g.ox + dx / st.z); g.n.y = Math.round(g.oy + dy / st.z);
        g.el.style.left = g.n.x + 'px'; g.el.style.top = g.n.y + 'px';
        g.kids.forEach(([k, kx, ky]) => { k.x = Math.round(kx + dx / st.z); k.y = Math.round(ky + dy / st.z); const ke = $(`[data-id="${k.id}"]`, world); if (ke) { ke.style.left = k.x + 'px'; ke.style.top = k.y + 'px'; } });
        drawEdges();
      } else if (g.type === 'resize') {
        g.n.width = Math.max(120, Math.round(g.ow + dx / st.z)); g.n.height = Math.max(60, Math.round(g.oh + dy / st.z));
        g.el.style.width = g.n.width + 'px'; g.el.style.height = g.n.height + 'px'; drawEdges();
      }
    });
    const up = e => {
      ptrs.delete(e.pointerId);
      if (!g) return;
      if (g.type === 'pinch') { if (ptrs.size === 0) g = null; else { const [p] = [...ptrs.values()]; g = { type: 'pan', sx: p[0], sy: p[1], x: st.x, y: st.y, moved: true }; } return; }
      const t = g; g = null;
      if (t.moved) { if (t.type === 'node' || t.type === 'resize') save(); return; }
      // taps
      if (t.type === 'node') {
        if (st.link && st.linkFrom && st.linkFrom !== t.n.id) {
          data.edges.push({ id: uid(), fromNode: st.linkFrom, toNode: t.n.id });
          st.link = false; st.linkFrom = null; hideHint(); st.sel = t.n.id; save(); draw(); return;
        }
        if (st.sel === t.n.id && t.n.type !== 'group') editNode(t.n);
        else { st.sel = t.n.id; st.selEdge = null; draw(); }
      } else if (t.type === 'edge') { st.selEdge = t.id; st.sel = null; draw(); }
      else { st.sel = null; st.selEdge = null; st.link = false; st.linkFrom = null; hideHint(); draw(); }
    };
    vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', up);
    vp.addEventListener('wheel', e => {
      e.preventDefault();
      const r = vp.getBoundingClientRect(), z = Math.max(.15, Math.min(3, st.z * (e.deltaY < 0 ? 1.1 : 0.9)));
      const wx = (e.clientX - r.left - st.x) / st.z, wy = (e.clientY - r.top - st.y) / st.z;
      st.z = z; st.x = e.clientX - r.left - wx * z; st.y = e.clientY - r.top - wy * z; apply();
    }, { passive: false });

    draw(); requestAnimationFrame(fit);
    return { destroy() {} };
  }
  return { template, mount };
})();
