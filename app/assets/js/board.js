/* board.js — kanban boards stored as markdown (Obsidian Kanban format) */
'use strict';
const Board = (() => {
  const isBoard = src => /^---\s*\n[\s\S]*?kanban-plugin[\s\S]*?\n---/.test(src || '');
  const DEFAULT_SETTINGS = '%% kanban:settings\n```\n{"kanban-plugin":"basic"}\n```\n%%';

  function parse(src) {
    const { front, body } = MD.splitFront(src);
    let main = body, settings = null;
    const si = main.indexOf('%% kanban:settings');
    if (si >= 0) { settings = main.slice(si).trim(); main = main.slice(0, si); }
    const lanes = [], head = []; let lane = null, card = null;   // head and lane.extra keep text that isn't a card
    for (const line of main.split('\n')) {
      let m;
      if ((m = /^##\s+(.*)$/.exec(line))) { lane = { title: m[1].trim(), cards: [], complete: false, extra: [] }; lanes.push(lane); card = null; }
      else if (!lane) { if (line.trim()) head.push(line); }
      else if (line.trim() === '**Complete**') lane.complete = true;
      else if ((m = /^\s*[-*]\s+\[([ xX])\]\s?(.*)$/.exec(line))) { card = { done: m[1] !== ' ', text: m[2].replace(/<br>/g, '\n') }; lane.cards.push(card); }
      else if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) { card = { done: false, text: m[1].replace(/<br>/g, '\n') }; lane.cards.push(card); }
      else if (card && /^\s{2,}\S/.test(line)) card.text += '\n' + line.trim();
      else if (line.trim()) { lane.extra.push(line); card = null; }
    }
    return { lanes, settings, front, head };
  }
  function serialize(b) {
    let s = b.front ? b.front.trimEnd() + '\n\n' : '---\n\nkanban-plugin: basic\n\n---\n\n';
    if (b.head && b.head.length) s += b.head.join('\n') + '\n\n';
    for (const l of b.lanes) {
      s += `## ${l.title}\n\n`;
      if (l.complete) s += '**Complete**\n';
      for (const c of l.cards) s += `- [${c.done ? 'x' : ' '}] ${c.text.replace(/\n/g, '<br>')}\n`;
      if (l.extra && l.extra.length) s += '\n' + l.extra.join('\n') + '\n';
      s += '\n\n';
    }
    return s + (b.settings || DEFAULT_SETTINGS) + '\n';
  }
  const template = () => serialize({ lanes: [{ title: 'To do', cards: [{ done: false, text: 'Hold a card to drag it' }, { done: false, text: 'Tap a card for options' }] }, { title: 'Doing', cards: [] }, { title: 'Done', cards: [{ done: true, text: 'Build the **Sanctum**' }] }] });

  /* mount(container, src, onChange(newSrc)) */
  function mount(view, src, onChange) {
    const b = parse(src);
    const root = h('div.board');
    view.innerHTML = ''; view.append(root);
    view.style.overflow = 'hidden';
    const commit = () => { onChange(serialize(b)); draw(); };

    function cardEl(c, li, ci) {
      const el = h('div.kcard' + (c.done ? '.done' : ''), h('span.ck'), h('div.kt', { html: MD.inline(c.text).replace(/\n/g, '<br>') }));
      el._pos = [li, ci];
      $('.ck', el).addEventListener('click', e => { e.stopPropagation(); c.done = !c.done; commit(); });
      el.addEventListener('click', () => { if (!dragging) cardMenu(li, ci); });
      attachDrag(el);
      return el;
    }
    function draw() {
      const sx = root.scrollLeft;
      root.innerHTML = '';
      b.lanes.forEach((l, li) => {
        const cards = h('div.lane-cards', l.cards.map((c, ci) => cardEl(c, li, ci)));
        cards._lane = li;
        root.append(h('div.lane',
          h('div.lane-h', h('b', l.title), h('span.count', l.cards.length),
            h('button.icon-btn', { title: 'Lane options', html: icon('dots'), on: { click: () => laneMenu(li) } })),
          cards,
          h('button.lane-add', { on: { click: () => addCard(li) } }, h('span', { 'data-icon': 'plus' }), 'Add card')));
      });
      root.append(h('button.lane.new', { on: { click: addLane } }, h('span', { 'data-icon': 'plus' }), 'Add lane'));
      hydrateIcons(root);
      root.scrollLeft = sx;
    }
    async function addCard(li) {
      const t = await cardText('New card', '');
      if (t) { b.lanes[li].cards.push({ done: false, text: t }); commit(); }
    }
    async function addLane() {
      const t = await promptBox('New lane', 'Lane name', '', 'Add');
      if (t) { b.lanes.push({ title: t, cards: [], extra: [] }); commit(); setTimeout(() => root.scrollTo({ left: root.scrollWidth, behavior: 'smooth' }), 50); }
    }
    function cardText(title, val) {
      return new Promise(res => {
        let done = false;
        const ta = h('textarea.inp', { autofocus: true, value: val, 'data-sel': 'no' });
        modal({ title, body: h('div.fld', h('label', 'Card (markdown works)'), ta),
          actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: () => { done = true; res(ta.value.trim()); } }],
          onClose: () => { if (!done) res(null); } });
      });
    }
    function cardMenu(li, ci) {
      const c = b.lanes[li].cards[ci];
      sheet(c.text.split('\n')[0].slice(0, 40), [
        { icon: 'edit', label: 'Edit card', onClick: async () => { const t = await cardText('Edit card', c.text); if (t) { c.text = t; commit(); } } },
        { icon: 'check', label: c.done ? 'Mark not done' : 'Mark done', onClick: () => { c.done = !c.done; commit(); } },
        ...b.lanes.map((l, i) => i === li ? null : { icon: 'move', label: 'Move to ' + l.title, onClick: () => { b.lanes[li].cards.splice(ci, 1); l.cards.push(c); commit(); } }),
        ci > 0 && { icon: 'up', label: 'Move up', onClick: () => { const a = b.lanes[li].cards; [a[ci - 1], a[ci]] = [a[ci], a[ci - 1]]; commit(); } },
        { icon: 'trash', label: 'Delete card', danger: true, onClick: () => { b.lanes[li].cards.splice(ci, 1); commit(); } },
      ]);
    }
    function laneMenu(li) {
      const l = b.lanes[li];
      sheet(l.title, [
        { icon: 'plus', label: 'Add card', onClick: () => addCard(li) },
        { icon: 'rename', label: 'Rename lane', onClick: async () => { const t = await promptBox('Rename lane', 'Lane name', l.title); if (t) { l.title = t; commit(); } } },
        li > 0 && { icon: 'up', label: 'Move lane left', onClick: () => { [b.lanes[li - 1], b.lanes[li]] = [b.lanes[li], b.lanes[li - 1]]; commit(); } },
        li < b.lanes.length - 1 && { icon: 'down', label: 'Move lane right', onClick: () => { [b.lanes[li + 1], b.lanes[li]] = [b.lanes[li], b.lanes[li + 1]]; commit(); } },
        { icon: 'check', label: l.complete ? 'Stop marking as complete' : 'Cards here are complete', onClick: () => { l.complete = !l.complete; commit(); } },
        { icon: 'trash', label: 'Delete lane', danger: true, onClick: async () => { if (await confirmBox('Delete lane?', `"${l.title}" and its ${l.cards.length} cards will be removed.`)) { b.lanes.splice(li, 1); commit(); } } },
      ]);
    }

    /* ----- drag: hold a card ~280ms, then move ----- */
    let dragging = null;
    function attachDrag(el) {
      let timer = null, sx = 0, sy = 0;
      const start = (x, y) => { sx = x; sy = y; timer = setTimeout(() => begin(el, x, y), 280); };
      const cancel = () => { clearTimeout(timer); timer = null; };
      el.addEventListener('touchstart', e => start(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
      el.addEventListener('touchmove', e => {
        const t = e.touches[0];
        if (dragging) { e.preventDefault(); move(t.clientX, t.clientY); }
        else if (Math.hypot(t.clientX - sx, t.clientY - sy) > 8) cancel();
      }, { passive: false });
      el.addEventListener('touchend', e => { cancel(); if (dragging) { e.preventDefault(); end(); } });
      el.addEventListener('touchcancel', () => { cancel(); if (dragging) end(); });
      el.addEventListener('mousedown', e => {
        start(e.clientX, e.clientY);
        const mm = ev => { if (dragging) move(ev.clientX, ev.clientY); else if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) cancel(); };
        const mu = () => { cancel(); document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); if (dragging) end(); };
        document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu);
      });
      el.addEventListener('contextmenu', e => e.preventDefault());
    }
    const place = (ghost, x, y) => { ghost.style.transform = `translate3d(${x}px,${y}px,0) rotate(2deg) scale(1.03)`; };
    function begin(el, x, y) {
      const r = el.getBoundingClientRect();
      const ghost = el.cloneNode(true); ghost.classList.add('ghost');
      ghost.style.width = r.width + 'px'; place(ghost, r.left, r.top);
      document.body.append(ghost);
      el.classList.add('placeholder');
      if (navigator.vibrate) navigator.vibrate(12);
      dragging = { el, ghost, dx: x - r.left, dy: y - r.top, from: el._pos, to: null, auto: 0 };
    }
    function move(x, y) {
      const d = dragging;
      place(d.ghost, x - d.dx, y - d.dy);
      const rr = root.getBoundingClientRect();
      d.auto = x < rr.left + 40 ? -12 : x > rr.right - 40 ? 12 : 0;
      if (d.auto && !d.raf) { const step = () => { if (!dragging || !dragging.auto) { if (dragging) dragging.raf = 0; return; } root.scrollLeft += dragging.auto; dragging.raf = requestAnimationFrame(step); }; d.raf = requestAnimationFrame(step); }
      $$('.lane', root).forEach(l => l.classList.remove('drop'));
      const under = document.elementFromPoint(x, y);
      const laneEl = under && under.closest('.lane:not(.new)');
      if (!laneEl) { d.to = null; return; }
      laneEl.classList.add('drop');
      const list = $('.lane-cards', laneEl);
      const others = $$('.kcard', list).filter(c => c !== d.el);
      let idx = others.length;
      for (let i = 0; i < others.length; i++) { const r = others[i].getBoundingClientRect(); if (y < r.top + r.height / 2) { idx = i; break; } }
      d.to = [list._lane, idx];
    }
    function end() {
      const d = dragging;
      d.ghost.remove();
      setTimeout(() => { dragging = null; }, 50);
      if (d.to) {
        const [fl, fc] = d.from, [tl, tc] = d.to;
        const [c] = b.lanes[fl].cards.splice(fc, 1);
        b.lanes[tl].cards.splice(tc, 0, c);
        if (b.lanes[tl].complete) c.done = true;
        commit();
      } else draw();
    }
    draw();
    return { destroy() { view.style.overflow = ''; } };
  }
  return { isBoard, parse, serialize, template, mount };
})();
