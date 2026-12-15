/* app.js — SITH SANCTUM main controller */
'use strict';
const ACCENTS = [
  ['Sith', '#ff2a55', '#ff5468'], ['Void', '#b14cff', '#3d8bff'], ['Ion', '#38e8ff', '#6b5cff'],
  ['Toxic', '#3dffa8', '#38e8ff'], ['Ember', '#ff9f1c', '#ff2a55'], ['Gold', '#ffc43d', '#ff5e3a'], ['Rose', '#ff4cc3', '#ff2a55'],
];
const DEFAULTS = { fontH: 'Orbitron', fontT: 'Chakra Petch', fontC: 'JetBrains Mono', sizeT: 17, sizeC: 14, lh: 1.65, accent: 0 };

const App = {
  tree: [], file: null, kind: null, src: '', mode: 'read', sel: -1, mounted: null,
  undo: [], redo: [], saveT: null, query: '',
  open_: new Set(JSON.parse(localStorage.getItem('sanctum.open') || '[]')),
  boards: new Set(JSON.parse(localStorage.getItem('sanctum.boards') || '[]')),
  settings: Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('sanctum.settings') || '{}')),

  init() {
    hydrateIcons();
    this.applySettings();
    $('#btn-menu').onclick = () => this.drawer(true);
    $('#scrim').onclick = () => this.drawer(false);
    $('#btn-home').onclick = () => { this.drawer(false); this.home(); };
    $('#btn-settings').onclick = () => { this.drawer(false); this.appearance(); };
    $('#btn-more').onclick = () => this.fileMenu();
    $('#title').onclick = () => this.file && this.renameItem({ path: this.file, dir: false, name: this.file.split('/').pop() });
    $$('.quick button').forEach(b => b.onclick = () => this.create(b.dataset.new, ''));
    $('#search').addEventListener('input', e => { this.query = e.target.value.trim().toLowerCase(); this.drawTree(); });
    // swipe from left edge opens drawer
    let sx = null, sy = 0;
    document.addEventListener('touchstart', e => { const t = e.touches[0]; sx = (t.clientX < 24 && !Layers.open) ? t.clientX : null; sy = t.clientY; }, { passive: true });
    document.addEventListener('touchmove', e => { if (sx == null) return; const t = e.touches[0]; if (t.clientX - sx > 60 && Math.abs(t.clientY - sy) < 50) { sx = null; this.drawer(true); } }, { passive: true });
    window.onBack = () => this.back();
    window.onNativeResume = () => this.boot();
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && this.mode === 'edit') { e.preventDefault(); this.doUndo(); }
      if (e.key === 'Escape') this.back();
    });
    this.boot();
  },

  boot() {
    if (!FS.hasAccess()) return this.gate();
    const wasGated = this.gated; this.gated = false;
    this.refresh();
    if (!this.allFiles().length && !localStorage.getItem('sanctum.seeded')) this.seed();
    const s = FS.read('.sanctum/settings.json');
    if (s) { try { this.settings = Object.assign({}, DEFAULTS, JSON.parse(s)); this.applySettings(); } catch (e) {} }
    if (this.file && FS.exists(this.file)) { if (wasGated) { this.setTopForFile(); this.render(); } return; }
    const last = localStorage.getItem('sanctum.last');
    if (last && FS.exists(last)) this.openFile(last); else this.home();
  },

  gate() {
    this.gated = true;
    this.setTop('', 'Sith Sanctum'); $('#modebar').innerHTML = ''; $('#toolbar').innerHTML = '';
    const v = $('#view'); v.innerHTML = '';
    v.append(h('div.gate', h('div.sigil', h('i')), h('h2', 'File access'),
      h('p', 'Your notes live as plain markdown files in Documents/SITH SANCTUM on your phone. Allow file access so the Sanctum can keep them there.'),
      h('button.btn.primary', { style: { width: '100%', marginTop: '18px' }, text: 'Allow file access', on: { click: () => FS.requestAccess() } }),
      h('p', { style: { fontSize: '13px', marginTop: '16px', color: 'var(--faint)' } }, 'On the next screen, switch on "Allow access to manage all files", then come back.')));
  },

  seed() {
    localStorage.setItem('sanctum.seeded', '1');
    FS.write('Welcome.md', `# Welcome to the Sanctum

Your notes are plain **markdown** files in \`Documents/SITH SANCTUM\`.

> [!sith] Three modes
> **Read** shows the finished note. **Edit** builds it step by step: tap a tool, type in the box, it inserts the line. **Source** is the raw markdown.

## Try it
- [ ] Open **Edit** and tap **H** to add a heading
- [ ] Tap **Style** for <span style="color:#ff5468;font-size:22px">color and size</span>
- [x] Find the Sanctum

==Highlights==, ~~strikes~~, \`code\`, #tags, and links to [[Ideas]] all work.

\`\`\`javascript
const power = "unlimited";
\`\`\`

| Mode | What it does |
| --- | --- |
| Read | Finished note |
| Edit | Build with boxes |
| Source | Raw markdown |

Footnotes work too.[^1]

[^1]: Like this one.
`);
    FS.write('Ideas.md', '# Ideas\n\n- A note linked from [[Welcome]]\n');
    FS.write('Boards/Tasks.md', Board.template());
    FS.write('Canvases/Map.canvas', Canvas.template());
    this.boards.add('Boards/Tasks.md'); this.saveSets();
    this.refresh();
  },

  /* ---------- tree ---------- */
  refresh() { try { this.tree = FS.tree(); } catch (e) { this.tree = []; } this.drawTree(); },
  allFiles(nodes = this.tree, out = []) {
    nodes.forEach(n => { if (n.name.startsWith('.')) return; if (n.dir) this.allFiles(n.children || [], out); else out.push(n); });
    return out;
  },
  kindOf(path) { return /\.canvas$/i.test(path) ? 'canvas' : this.boards.has(path) ? 'board' : 'note'; },
  iconOf(kind) { return kind === 'canvas' ? 'canvas' : kind === 'board' ? 'board' : 'note'; },
  visible(n) { return !n.name.startsWith('.') && (n.dir || /\.(md|canvas|markdown|txt)$/i.test(n.name)); },
  sortNodes(arr) { return [...arr].filter(n => this.visible(n)).sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true })); },
  drawTree() {
    const t = $('#tree'); t.innerHTML = '';
    const row = (n, d) => {
      const kind = n.dir ? 'folder' : this.kindOf(n.path);
      const open = this.open_.has(n.path);
      const el = h('div.t-row' + (n.dir ? '.folder' : '.kind-' + kind) + (open ? '.open' : '') + (n.path === this.file ? '.active' : ''),
        { style: { '--d': d } },
        n.dir ? h('span.chev', { html: icon('chev') }) : h('span', { style: { width: '14px', flex: 'none' } }),
        h('span', { html: icon(n.dir ? (open ? 'folderOpen' : 'folder') : this.iconOf(kind)), 'data-icon': '' }),
        h('span.nm', n.dir ? n.name : n.name.replace(/\.(md|canvas)$/i, '')),
        h('button.more', { html: icon('dots'), on: { click: e => { e.stopPropagation(); this.itemMenu(n); } } }));
      el.addEventListener('click', () => {
        if (n.dir) { open ? this.open_.delete(n.path) : this.open_.add(n.path); this.saveSets(); this.drawTree(); }
        else { this.drawer(false); this.openFile(n.path); }
      });
      let lp; el.addEventListener('touchstart', () => { lp = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(10); this.itemMenu(n); }, 520); }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(ev => el.addEventListener(ev, () => clearTimeout(lp), { passive: true }));
      el.addEventListener('contextmenu', e => e.preventDefault());
      t.append(el);
    };
    if (this.query) {
      const hits = this.allFiles().filter(f => this.visible(f) && f.path.toLowerCase().includes(this.query));
      hits.forEach(f => row(f, 0));
      if (!hits.length) t.append(h('div.t-empty', 'Nothing matches'));
      return;
    }
    const walk = (nodes, d) => this.sortNodes(nodes).forEach(n => { row(n, d); if (n.dir && this.open_.has(n.path)) walk(n.children || [], d + 1); });
    walk(this.tree, 0);
    if (!t.children.length) t.append(h('div.t-empty', 'The Sanctum is empty. Create a note above.'));
  },
  saveSets() {
    localStorage.setItem('sanctum.open', JSON.stringify([...this.open_]));
    localStorage.setItem('sanctum.boards', JSON.stringify([...this.boards]));
  },
  drawer(on) { $('#app').classList.toggle('drawer', on); if (on) this.refresh(); },

  itemMenu(n) {
    const items = n.dir ? [
      { icon: 'note', label: 'New note here', onClick: () => this.create('note', n.path) },
      { icon: 'board', label: 'New board here', onClick: () => this.create('board', n.path) },
      { icon: 'canvas', label: 'New canvas here', onClick: () => this.create('canvas', n.path) },
      { icon: 'folder', label: 'New folder here', onClick: () => this.create('folder', n.path) },
      { icon: 'rename', label: 'Rename or move', onClick: () => this.renameItem(n) },
      { icon: 'trash', label: 'Delete folder', danger: true, onClick: () => this.deleteItem(n) },
    ] : [
      { icon: 'eye', label: 'Open', onClick: () => { this.drawer(false); this.openFile(n.path); } },
      { icon: 'rename', label: 'Rename or move', onClick: () => this.renameItem(n) },
      { icon: 'copy', label: 'Duplicate', onClick: () => this.duplicate(n.path) },
      { icon: 'trash', label: 'Delete', danger: true, onClick: () => this.deleteItem(n) },
    ];
    sheet(n.name, items);
  },

  uniquePath(base, ext) {
    let p = base + ext, i = 2;
    while (FS.exists(p)) p = `${base} ${i++}${ext}`;
    return p;
  },
  async create(kind, dir) {
    const label = { note: 'New note', board: 'New board', canvas: 'New canvas', folder: 'New folder' }[kind];
    const name = await promptBox(label, 'Name', kind === 'folder' ? 'Folder' : kind === 'note' ? 'Untitled' : kind === 'board' ? 'Board' : 'Canvas', 'Create');
    if (!name) return;
    const clean = name.replace(/[\\:*?"<>|]/g, '').replace(/^\/+|\/+$/g, '');
    if (!clean) return;
    const base = (dir ? dir + '/' : '') + clean;
    if (kind === 'folder') {
      const p = this.uniquePath(base, '');
      FS.mkdir(p); this.open_.add(p); if (dir) this.open_.add(dir); this.saveSets(); this.refresh(); toast('Folder created');
      return;
    }
    const ext = kind === 'canvas' ? '.canvas' : '.md';
    const p = this.uniquePath(base.replace(/\.(md|canvas)$/i, ''), ext);
    const content = kind === 'board' ? Board.template() : kind === 'canvas' ? Canvas.template() : `# ${clean.split('/').pop()}\n\n`;
    if (!FS.write(p, content)) return toast('Could not create the file');
    if (kind === 'board') this.boards.add(p);
    if (dir) this.open_.add(dir);
    this.saveSets(); this.refresh(); this.drawer(false);
    this.openFile(p, kind === 'note' ? 'edit' : null);
  },
  async renameItem(n) {
    const isFile = !n.dir, ext = isFile ? (n.name.match(/\.(md|canvas)$/i) || [''])[0] : '';
    const dir = n.path.includes('/') ? n.path.slice(0, n.path.lastIndexOf('/')) : '';
    const cur = (dir ? dir + '/' : '') + n.name.slice(0, n.name.length - ext.length);
    const v = await promptBox('Rename', 'Name (use folder/name to move)', cur);
    if (!v || v === cur) return;
    const to = v.replace(/[\\:*?"<>|]/g, '').replace(/^\/+|\/+$/g, '') + ext;
    if (FS.exists(to)) return toast('Something with that name already exists');
    if (!FS.rename(n.path, to)) return toast('Rename failed');
    const remap = p => p === n.path ? to : p.startsWith(n.path + '/') ? to + p.slice(n.path.length) : p;
    this.boards = new Set([...this.boards].map(remap)); this.open_ = new Set([...this.open_].map(remap)); this.saveSets();
    if (this.file) { const nf = remap(this.file); if (nf !== this.file) { this.file = nf; localStorage.setItem('sanctum.last', nf); this.setTopForFile(); } }
    this.refresh(); toast('Renamed');
  },
  async deleteItem(n) {
    const what = n.dir ? `the folder "${n.name}" and everything in it` : `"${n.name}"`;
    if (!(await confirmBox('Delete?', `This permanently deletes ${what} from your phone.`))) return;
    if (!FS.remove(n.path)) return toast('Delete failed');
    if (this.file && (this.file === n.path || this.file.startsWith(n.path + '/'))) { this.file = null; this.home(); }
    this.boards.delete(n.path); this.saveSets(); this.refresh(); toast('Deleted');
  },
  duplicate(p) {
    if (!this.flush()) return;
    const m = p.match(/^(.*?)(\.(md|canvas))?$/i);
    const np = this.uniquePath(m[1] + ' copy', m[2] || '');
    FS.write(np, FS.read(p) || ''); if (this.boards.has(p)) this.boards.add(np); this.saveSets(); this.refresh(); toast('Duplicated');
  },

  /* ---------- views ---------- */
  setTop(crumb, title) { $('#crumb').textContent = crumb; $('#title').textContent = title; },
  setTopForFile() {
    const parts = this.file.split('/'), name = parts.pop().replace(/\.(md|canvas)$/i, '');
    this.setTop(['Sanctum', ...parts].join('  /  '), name);
  },
  unmount() { if (this.mounted) { this.mounted.destroy(); this.mounted = null; } $('#view').style.overflow = ''; },
  resetView() { const v = $('#view'); v.style.animation = 'none'; v.offsetHeight; v.style.animation = ''; v.scrollTop = 0; },

  home() {
    if (!this.flush()) return;
    this.unmount();
    this.file = null; localStorage.removeItem('sanctum.last'); this.drawTree();
    this.setTop('', 'Home'); $('#modebar').innerHTML = ''; $('#toolbar').innerHTML = ''; $('#save-dot').className = '';
    const files = this.allFiles().filter(f => this.visible(f));
    const count = k => files.filter(f => this.kindOf(f.path) === k).length;
    const recent = [...files].sort((a, b) => (b.mtime || 0) - (a.mtime || 0)).slice(0, 8);
    const v = $('#view'); v.innerHTML = ''; this.resetView();
    const ago = t => { if (!t) return ''; const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; };
    v.append(
      h('div.hero', h('h1', 'Sith Sanctum'), h('p', FS.root())),
      h('div.stats', [['Notes', count('note')], ['Boards', count('board')], ['Canvases', count('canvas')]].map(([l, n]) => h('div.stat', h('b', n), h('span', l)))),
      h('div.sec-h', 'Create'),
      h('div.create-row', [['note', 'Note', 'Markdown page'], ['board', 'Board', 'Kanban lanes'], ['canvas', 'Canvas', 'Cards and links'], ['folder', 'Folder', 'Organize']].map(([k, t, s]) =>
        h('button.create', { on: { click: () => this.create(k, '') } }, h('div.ic-wrap', { html: icon(k) }), h('div', h('b', t), h('span', s))))),
      h('div.sec-h', 'Recent'),
      recent.length ? '' : h('div.home-empty', 'No notes yet. Create one above.'),
      h('div.cards', recent.map(f => {
        const k = this.kindOf(f.path);
        return h('div.card.kind-' + k, { on: { click: () => this.openFile(f.path) } },
          h('span', { html: icon(this.iconOf(k)), 'data-icon': '' }), h('b', f.name.replace(/\.(md|canvas)$/i, '')), h('span', ago(f.mtime)));
      })));
  },

  openFile(path, mode) {
    if (!this.flush()) return;
    this.unmount();
    const src = FS.read(path);
    if (src == null) { toast('Could not open ' + path); this.refresh(); return this.home(); }
    this.file = path; this.src = src; this.sel = -1; this.undo = []; this.redo = [];
    localStorage.setItem('sanctum.last', path);
    if (/\.canvas$/i.test(path)) this.kind = 'canvas';
    else if (Board.isBoard(src)) { this.kind = 'board'; if (!this.boards.has(path)) { this.boards.add(path); this.saveSets(); } }
    else { this.kind = 'note'; if (this.boards.delete(path)) this.saveSets(); }
    this.mode = mode || (this.kind === 'board' ? 'board' : this.kind === 'canvas' ? 'canvas' : (localStorage.getItem('sanctum.mode') || 'read'));
    if (this.kind === 'note' && !['read', 'edit', 'source'].includes(this.mode)) this.mode = 'read';
    this.setTopForFile(); this.drawTree();
    $('#save-dot').className = 'show';
    this.render();
  },

  modeBar() {
    const mb = $('#modebar'); mb.innerHTML = '';
    const modes = this.kind === 'note' ? [['read', 'eye', 'Read'], ['edit', 'wand', 'Edit'], ['source', 'code', 'Source']]
      : this.kind === 'board' ? [['board', 'board', 'Board'], ['source', 'code', 'Source']]
      : [['canvas', 'canvas', 'Canvas'], ['source', 'code', 'JSON']];
    const pill = h('span.pill');
    const seg = h('div.seg', pill, modes.map(([k, ic, l]) => h('button' + (k === this.mode ? '.on' : ''), {
      'data-m': k, on: { click: () => { if (this.mode === k) return; const on = $('button.on', seg); this.pillFrom = on ? on.offsetLeft : null; this.flush(); this.mode = k; if (this.kind === 'note') localStorage.setItem('sanctum.mode', k); this.sel = -1; this.render(); } }
    }, h('span', { html: icon(ic), 'data-icon': '' }), l)));
    mb.append(seg);
    const from = this.pillFrom; this.pillFrom = null;
    requestAnimationFrame(() => {
      const on = $('button.on', seg); if (!on) return;
      const to = x => { pill.style.transform = `translateX(${x}px)`; };
      pill.style.width = on.offsetWidth + 'px';
      if (from != null) { to(from); pill.offsetWidth; pill.classList.add('slide'); }   // slide over from the tab that was on
      to(on.offsetLeft);
    });
  },

  render() {
    this.unmount();
    this.modeBar();
    const v = $('#view'), tb = $('#toolbar');
    v.innerHTML = ''; tb.innerHTML = '';
    if (this.mode === 'board') { this.mounted = Board.mount(v, this.src, s => this.change(s)); return; }
    if (this.mode === 'canvas') {
      this.mounted = Canvas.mount(v, this.src, s => this.change(s), {
        readFile: p => FS.read(p), openFile: p => this.openFile(p),
        listNotes: () => this.allFiles().filter(f => /\.md$/i.test(f.path) && !this.boards.has(f.path)).map(f => f.path),
      });
      return;
    }
    if (this.mode === 'source') return this.renderSource();
    if (this.mode === 'edit') return this.renderEdit();
    this.renderRead();
  },

  renderRead() {
    const v = $('#view'); this.resetView();
    const { props, body } = MD.splitFront(this.src);
    const page = h('div.page');
    if (props) page.append(h('div.frontmatter', { html: MD.propsHtml(props) }));
    const md = h('div.md', { html: MD.render(body) });
    MD.enhance(md, {
      onWiki: n => this.openWiki(n),
      onTask: (i, c) => { const fm = MD.splitFront(this.src); this.change(fm.front + MD.toggleTask(fm.body, i, c), true); },
    });
    if (!body.trim()) md.append(h('div.edit-empty', 'This note is empty. Switch to ', h('b', 'Edit'), ' to start building it.'));
    page.append(md); v.append(page);
  },

  /* ----- Edit mode: build the note block by block ----- */
  renderEdit() {
    const v = $('#view'), tb = $('#toolbar');
    const undoB = h('button.tb', { html: icon('undo'), title: 'Undo', on: { click: () => this.doUndo() } });
    const redoB = h('button.tb', { html: icon('redo'), title: 'Redo', on: { click: () => this.doRedo() } });
    buildToolbar(tb, t => this.useTool(t), [undoB, redoB, h('div.tb.sep')]);
    const { body } = MD.splitFront(this.src);
    const blocks = MD.blocks(body).filter(b => b.raw.trim());
    if (this.sel >= blocks.length) this.sel = blocks.length - 1;
    const page = h('div.page.blocks');
    if (!blocks.length) page.append(h('div.edit-empty', h('b', 'Build your note.'), h('br'), 'Tap a tool above, H for a heading, B for bold, Style for color and size. Type in the box and it is added here.'));
    blocks.forEach((b, i) => {
      const md = MD.enhance(h('div.md', { html: MD.render(b.raw) }), { onWiki: n => this.openWiki(n) });
      const el = h('div.blk' + (i === this.sel ? '.sel' : ''), md,
        h('div.blk-actions',
          h('button', { html: icon('edit') + 'Edit', on: { click: e => { e.stopPropagation(); this.editBlock(i); } } }),
          h('button', { html: icon('up'), on: { click: e => { e.stopPropagation(); this.moveBlock(i, -1); } } }),
          h('button', { html: icon('down'), on: { click: e => { e.stopPropagation(); this.moveBlock(i, 1); } } }),
          h('button.danger', { html: icon('trash'), on: { click: e => { e.stopPropagation(); this.deleteBlock(i); } } })));
      el.addEventListener('click', e => {
        if (e.target.closest('a,input,summary')) return;
        this.sel = this.sel === i ? -1 : i;
        $$('.blk', page).forEach((x, j) => x.classList.toggle('sel', j === this.sel));
        this.placeCursor(page);
      });
      page.append(el);
    });
    v.innerHTML = ''; v.append(page);
    this.placeCursor(page);
  },
  placeCursor(page) {
    $$('.insert-here', page).forEach(x => x.remove());
    const blks = $$('.blk', page);
    const mark = h('div.insert-here', this.sel >= 0 ? 'Inserts here' : 'Inserts at end');
    if (this.sel >= 0 && blks[this.sel]) blks[this.sel].after(mark); else if (blks.length) page.append(mark);
  },
  getBlocks() { const fm = MD.splitFront(this.src); return { fm, blocks: MD.blocks(fm.body).filter(b => b.raw.trim()).map(b => b.raw.replace(/\s+$/, '')) }; },
  setBlocks(fm, blocks) { this.change(fm.front + (blocks.length ? blocks.join('\n\n') + '\n' : '')); },
  nextFootnote() { const ns = [...this.src.matchAll(/\[\^(\d+)\]/g)].map(m => +m[1]); return ns.length ? Math.max(...ns) + 1 : 1; },
  useTool(tool) {
    if (this.mode === 'source') return this.sourceTool(tool);
    openTool(tool, {
      appendable: this.sel >= 0, nextFootnote: () => this.nextFootnote(),
      onInsert: (md, o) => {
        const { fm, blocks } = this.getBlocks();
        if (o.append && this.sel >= 0 && blocks[this.sel] != null) blocks[this.sel] += ' ' + md;
        else { const at = this.sel >= 0 ? this.sel + 1 : blocks.length; blocks.splice(at, 0, md); this.sel = at; }
        const fn = (md.match(/\[\^(\d+)\]$/) || [])[1];
        if (o.footnote && fn) blocks.push(`[^${fn}]: ${o.footnote.replace(/\n/g, ' ')}`);
        this.setBlocks(fm, blocks); this.renderEdit();
        requestAnimationFrame(() => { const s = $('.blk.sel'); if (s) s.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
      },
    });
  },
  editBlock(i) {
    const { fm, blocks } = this.getBlocks();
    const raw = blocks[i];
    const hm = /^(#{1,6})\s+(.*)$/.exec(raw);
    if (hm && !raw.includes('\n')) {
      const tool = Object.assign({}, TOOLS.find(t => t.id === 'h'));
      tool.fields = [{ k: 'level', type: 'seg', opts: ['1', '2', '3', '4', '5', '6'], labels: ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'], def: String(hm[1].length) }, { k: 'text', type: 'text', label: 'Heading text', def: hm[2] }];
      tool.title = 'Edit heading';
      return openTool(tool, { onInsert: md => { blocks[i] = md; this.setBlocks(fm, blocks); this.renderEdit(); } });
    }
    const ta = h('textarea.inp.code', { value: raw, autofocus: true, 'data-sel': 'no', style: { minHeight: '160px' } });
    const prev = h('div.preview');
    const upd = () => { prev.innerHTML = ''; prev.append(MD.enhance(h('div.md', { html: MD.render(ta.value) }))); };
    ta.addEventListener('input', upd); upd();
    modal({ title: 'Edit block', badge: icon('edit'), body: [h('div.fld', h('label', 'Markdown'), ta), h('div.fld', h('label', 'Preview'), prev)],
      actions: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: () => {
        if (ta.value.trim()) blocks[i] = ta.value.replace(/\s+$/, ''); else blocks.splice(i, 1);
        this.setBlocks(fm, blocks); this.renderEdit();
      } }] });
  },
  moveBlock(i, d) {
    const { fm, blocks } = this.getBlocks(); const j = i + d;
    if (j < 0 || j >= blocks.length) return;
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; this.sel = j;
    this.setBlocks(fm, blocks); this.renderEdit();
  },
  deleteBlock(i) {
    const { fm, blocks } = this.getBlocks(); blocks.splice(i, 1);
    this.sel = Math.min(i, blocks.length - 1);
    this.setBlocks(fm, blocks); this.renderEdit(); toast('Block deleted · Undo is in the toolbar');
  },
  doUndo() { if (!this.undo.length) return toast('Nothing to undo'); this.redo.push(this.src); this.src = this.undo.pop(); this.scheduleSave(); this.render(); },
  doRedo() { if (!this.redo.length) return toast('Nothing to redo'); this.undo.push(this.src); this.src = this.redo.pop(); this.scheduleSave(); this.render(); },

  /* ----- Source mode ----- */
  renderSource() {
    const v = $('#view'), tb = $('#toolbar');
    const ta = h('textarea.source', { spellcheck: false, autocapitalize: 'off', autocomplete: 'off', value: this.src });
    ta.addEventListener('input', () => this.change(ta.value, false, true));
    this.ta = ta;
    if (this.kind === 'note') buildToolbar(tb, t => this.useTool(t));
    else tb.innerHTML = '';
    v.innerHTML = ''; v.append(ta);
    if (this.kind !== 'note') ta.style.fontSize = '13px';
  },
  sourceTool(tool) {
    const ta = this.ta; if (!ta) return;
    const s = ta.selectionStart, e = ta.selectionEnd, selected = ta.value.slice(s, e);
    const put = (text, block) => {
      const before = ta.value.slice(0, s), after = ta.value.slice(e);
      let ins = text;
      if (block) { if (before && !before.endsWith('\n\n')) ins = (before.endsWith('\n') ? '\n' : '\n\n') + ins; ins += after.startsWith('\n') ? '\n' : '\n\n'; }
      ta.value = before + ins + after;
      const pos = before.length + ins.length; ta.focus(); ta.setSelectionRange(pos, pos);
      this.change(ta.value, false, true);
    };
    if (tool.wrap && selected) return put(tool.wrap[0] + selected + tool.wrap[1], false);
    openTool(tool, {
      selectedText: selected, nextFootnote: () => this.nextFootnote(),
      onInsert: (md, o) => {
        put(md, tool.kind === 'block');
        if (o.footnote) { const n = (md.match(/\[\^(\d+)\]$/) || [0, 1])[1]; ta.value = ta.value.replace(/\s*$/, '') + `\n\n[^${n}]: ${o.footnote.replace(/\n/g, ' ')}\n`; this.change(ta.value, false, true); }
      },
    });
  },

  /* ---------- saving ---------- */
  change(src, rerender = false, typing = false) {
    if (src === this.src) return;
    if (!typing || !this.lastSnap || Date.now() - this.lastSnap > 1500) { this.undo.push(this.src); if (this.undo.length > 200) this.undo.shift(); this.redo = []; this.lastSnap = Date.now(); }
    this.src = src;
    if (rerender) this.render();
    this.scheduleSave();
  },
  scheduleSave() {
    $('#save-dot').className = 'show dirty';
    clearTimeout(this.saveT); this.saveT = setTimeout(() => this.flush(true), 500);
  },
  flush(quiet = false) {
    if (!this.saveT || !this.file) return true;
    clearTimeout(this.saveT); this.saveT = null;
    if (FS.write(this.file, this.src)) { $('#save-dot').className = 'show'; this.saveFailed = false; return true; }
    // keep the text open and try again; callers that would leave the note stop on false
    if (!this.saveFailed || !quiet) toast('Could not save. The note stays open and will retry.', 3000);
    this.saveFailed = true;
    this.saveT = setTimeout(() => this.flush(true), 5000);
    return false;
  },

  openWiki(name) {
    const target = name.split('#')[0].trim().toLowerCase();
    const f = this.allFiles().find(x => x.name.replace(/\.md$/i, '').toLowerCase() === target || x.path.replace(/\.md$/i, '').toLowerCase() === target);
    if (f) return this.openFile(f.path);
    confirmBox('Create note?', `"${name}" doesn't exist yet. Create it?`, 'Create', 'primary').then(ok => {
      if (!ok) return; const p = this.uniquePath(name.replace(/[\\:*?"<>|]/g, ''), '.md'); FS.write(p, `# ${name}\n\n`); this.refresh(); this.openFile(p, 'edit');
    });
  },

  fileMenu() {
    if (!this.file) return sheet('Sanctum', [
      { icon: 'gear', label: 'Appearance', onClick: () => this.appearance() },
      { icon: 'info', label: 'About', onClick: () => this.about() },
    ]);
    const n = { path: this.file, dir: false, name: this.file.split('/').pop() };
    sheet(n.name, [
      { icon: 'rename', label: 'Rename or move', onClick: () => this.renameItem(n) },
      { icon: 'copy', label: 'Duplicate', onClick: () => this.duplicate(n.path) },
      { icon: 'gear', label: 'Appearance', onClick: () => this.appearance() },
      { icon: 'home', label: 'Home', onClick: () => this.home() },
      { icon: 'trash', label: 'Delete', danger: true, onClick: () => this.deleteItem(n) },
    ]);
  },
  about() {
    modal({ title: 'Sith Sanctum', badge: icon('info'), body: [h('p', { style: { color: 'var(--dim)', lineHeight: 1.6, margin: 0 } },
      'Markdown notes, boards and canvases, stored as plain files in ', h('b', FS.root()), '. ', `${window.SANCTUM_FONTS.length} fonts bundled.`)], actions: [{ label: 'Close', kind: 'primary' }] });
  },

  /* ---------- appearance ---------- */
  applySettings() {
    const s = this.settings, r = document.documentElement.style, a = ACCENTS[s.accent] || ACCENTS[0];
    r.setProperty('--font-h', `'${s.fontH}',sans-serif`); r.setProperty('--font-t', `'${s.fontT}',sans-serif`); r.setProperty('--font-c', `'${s.fontC}',monospace`);
    r.setProperty('--size-t', s.sizeT + 'px'); r.setProperty('--size-c', s.sizeC + 'px'); r.setProperty('--lh', s.lh);
    r.setProperty('--accent', a[1]); r.setProperty('--accent2', a[2]);
    r.setProperty('--glow', a[1] + '73'); r.setProperty('--glow2', a[2] + '59');
    r.setProperty('--on-accent', this.isLight(a[1]) ? '#070204' : '#ffffff');
  },
  isLight(hex) { const [r, g, b] = [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b > .35; },
  saveSettings() {
    localStorage.setItem('sanctum.settings', JSON.stringify(this.settings));
    if (FS.hasAccess()) FS.write('.sanctum/settings.json', JSON.stringify(this.settings, null, 2));
    this.applySettings();
  },
  appearance() {
    const s = this.settings;
    const fontRow = (key, label, cat) => {
      const v = h('span.v', { style: { fontFamily: `'${s[key]}'` } }, s[key]);
      return h('button.set-row', { on: { click: async () => { const f = await pickFont(label + ' font', s[key], cat); if (f) { s[key] = f; v.textContent = f; v.style.fontFamily = `'${f}'`; this.saveSettings(); } } } },
        h('span.k', label), v, h('span', { html: icon('chev'), 'data-icon': '' }));
    };
    const slider = (key, label, min, max, step = 1) => {
      const out = h('b', s[key] + (step < 1 ? '' : 'px'));
      const r = h('input.range', { type: 'range', min, max, step, value: s[key] });
      r.addEventListener('input', () => { s[key] = +r.value; out.textContent = r.value + (step < 1 ? '' : 'px'); this.saveSettings(); });
      return h('div.fld', h('div.toggle-row', h('label', label), out), r);
    };
    const acc = h('div.accents', ACCENTS.map(([n, a, b], i) => h('button.accent-opt' + (i === s.accent ? '.on' : ''), {
      title: n, style: { background: `linear-gradient(135deg,${a},${b})` },
      on: { click: e => { s.accent = i; $$('.accent-opt', acc).forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); this.saveSettings(); } }
    })));
    modal({ title: 'Appearance', badge: icon('gear'), body: [
      h('div.fld', h('label', 'Accent'), acc),
      h('div.fld', h('label', 'Fonts'), fontRow('fontH', 'Headings', 'all'), fontRow('fontT', 'Text', 'sans_serif'), fontRow('fontC', 'Code', 'mono')),
      slider('sizeT', 'Text size', 9, 60), slider('sizeC', 'Code size', 9, 60), slider('lh', 'Line spacing', 1.1, 2.4, 0.05),
      h('button.btn', { style: { flex: 'none' }, text: 'Reset to defaults', on: { click: () => { this.settings = Object.assign({}, DEFAULTS); this.saveSettings(); Layers.close(); toast('Defaults restored'); } } }),
    ], actions: [{ label: 'Done', kind: 'primary', onClick: () => { if (this.file && this.mode !== 'source') this.render(); } }] });
  },

  back() {
    if (Layers.close()) return true;
    if ($('#app').classList.contains('drawer')) { this.drawer(false); return true; }
    if (this.mode === 'edit' && this.sel >= 0) { this.sel = -1; this.renderEdit(); return true; }
    if (this.file) { this.home(); return true; }
    return false;
  },
};
window.addEventListener('beforeunload', () => App.flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) App.flush(); });
App.init();
