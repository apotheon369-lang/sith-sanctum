/* tools.js — the formatting toolbar. Each tool opens a box, you type, it inserts finished markdown. */
'use strict';
const LANGS = ['', 'javascript', 'typescript', 'python', 'java', 'kotlin', 'bash', 'json', 'html', 'css', 'markdown', 'sql', 'c', 'cpp', 'csharp', 'rust', 'go', 'php', 'ruby', 'swift', 'yaml', 'xml', 'lua'];
const CALLOUTS = ['note', 'info', 'tip', 'success', 'warning', 'danger', 'bug', 'question', 'quote', 'example', 'sith'];
const TOOL_MEM = {};
const lines = s => s.split('\n').map(l => l.trimEnd()).filter(l => l.trim());
const styleSpan = (text, css) => `<span style="${css}">${text}</span>`;

/* kind: 'block' inserts a new block; 'inline' can also be appended to the selected block / wrap a source selection */
const TOOLS = [
  { id: 'h', label: '<b>H</b>', title: 'Heading', kind: 'block',
    fields: [{ k: 'level', type: 'seg', opts: ['1', '2', '3', '4', '5', '6'], def: '2', labels: ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'] }, { k: 'text', type: 'text', label: 'Heading text' }],
    build: v => '#'.repeat(+v.level) + ' ' + v.text },
  { id: 'p', label: '¶', title: 'Paragraph', kind: 'block', fields: [{ k: 'text', type: 'area', label: 'Text' }], build: v => v.text },
  '|',
  { id: 'b', label: '<b>B</b>', title: 'Bold', kind: 'inline', wrap: ['**', '**'], fields: [{ k: 'text', type: 'text', label: 'Bold text' }], build: v => `**${v.text}**` },
  { id: 'i', label: '<i style="font-family:serif;font-size:17px">I</i>', title: 'Italic', kind: 'inline', wrap: ['*', '*'], fields: [{ k: 'text', type: 'text', label: 'Italic text' }], build: v => `*${v.text}*` },
  { id: 'u', label: '<u>U</u>', title: 'Underline', kind: 'inline', wrap: ['<u>', '</u>'], fields: [{ k: 'text', type: 'text', label: 'Underlined text' }], build: v => `<u>${v.text}</u>` },
  { id: 's', label: '<s>S</s>', title: 'Strikethrough', kind: 'inline', wrap: ['~~', '~~'], fields: [{ k: 'text', type: 'text', label: 'Struck text' }], build: v => `~~${v.text}~~` },
  { id: 'mark', label: '<mark style="background:rgba(255,84,104,.32);color:#f8ecee;border-radius:5px;padding:0 4px">ab</mark>', title: 'Highlight', kind: 'inline', wrap: ['==', '=='], fields: [{ k: 'text', type: 'text', label: 'Highlighted text' }], build: v => `==${v.text}==` },
  { id: 'code', label: '<span data-icon="code"></span>', title: 'Inline code', kind: 'inline', wrap: ['`', '`'], fields: [{ k: 'text', type: 'text', label: 'Code', mono: true }], build: v => '`' + v.text + '`' },
  '|',
  { id: 'style', label: '<span class="sw"></span>Style', title: 'Styled text', kind: 'inline', accent: true,
    fields: [{ k: 'text', type: 'text', label: 'Text' }, { k: 'useColor', type: 'toggle', label: 'Color', def: true }, { k: 'color', type: 'color' },
      { k: 'useSize', type: 'toggle', label: 'Size', def: true }, { k: 'size', type: 'size', def: 24 }, { k: 'useFont', type: 'toggle', label: 'Font', def: false }, { k: 'font', type: 'font' },
      { k: 'bold', type: 'toggle', label: 'Bold', def: false }],
    build: v => {
      const css = [v.useColor && `color:${v.color}`, v.useSize && `font-size:${v.size}px`, v.useFont && `font-family:'${v.font}'`, v.bold && 'font-weight:700'].filter(Boolean).join(';');
      return css ? styleSpan(v.text, css) : v.text;
    } },
  { id: 'color', label: '<span data-icon="palette"></span>Color', title: 'Text color', kind: 'inline',
    fields: [{ k: 'text', type: 'text', label: 'Text' }, { k: 'color', type: 'color' }], build: v => styleSpan(v.text, `color:${v.color}`) },
  { id: 'size', label: '<span><b style="font-size:12px">A</b><b style="font-size:18px">A</b></span>', title: 'Font size (9–60)', kind: 'inline',
    fields: [{ k: 'text', type: 'text', label: 'Text' }, { k: 'size', type: 'size', def: 28 }], build: v => styleSpan(v.text, `font-size:${v.size}px`) },
  { id: 'font', label: '<span style="font-family:\'Great Vibes\';font-size:20px">Aa</span>', title: 'Font', kind: 'inline',
    fields: [{ k: 'text', type: 'text', label: 'Text' }, { k: 'font', type: 'font' }], build: v => styleSpan(v.text, `font-family:'${v.font}'`) },
  '|',
  { id: 'ul', label: '•&nbsp;List', title: 'Bullet list', kind: 'block', fields: [{ k: 'items', type: 'area', label: 'One item per line' }], build: v => lines(v.items).map(l => '- ' + l).join('\n') },
  { id: 'ol', label: '1.&nbsp;List', title: 'Numbered list', kind: 'block', fields: [{ k: 'items', type: 'area', label: 'One item per line' }], build: v => lines(v.items).map((l, i) => `${i + 1}. ${l}`).join('\n') },
  { id: 'task', label: '<span data-icon="check"></span>Tasks', title: 'Task list', kind: 'block', fields: [{ k: 'items', type: 'area', label: 'One task per line' }], build: v => lines(v.items).map(l => '- [ ] ' + l).join('\n') },
  { id: 'quote', label: '<span data-icon="quote"></span>', title: 'Quote', kind: 'block', fields: [{ k: 'text', type: 'area', label: 'Quote' }], build: v => v.text.split('\n').map(l => '> ' + l).join('\n') },
  { id: 'callout', label: '<span data-icon="info"></span>Callout', title: 'Callout', kind: 'block',
    fields: [{ k: 'type', type: 'seg', opts: CALLOUTS, def: 'note' }, { k: 'title', type: 'text', label: 'Title (optional)', optional: true }, { k: 'text', type: 'area', label: 'Content' }],
    build: v => `> [!${v.type}]${v.title ? ' ' + v.title : ''}\n` + v.text.split('\n').map(l => '> ' + l).join('\n') },
  { id: 'codeblock', label: '{&nbsp;}', title: 'Code block', kind: 'block',
    fields: [{ k: 'lang', type: 'select', opts: LANGS, label: 'Language', def: 'javascript' }, { k: 'code', type: 'area', label: 'Code', mono: true }],
    build: v => '```' + v.lang + '\n' + v.code.replace(/\n+$/, '') + '\n```' },
  { id: 'table', label: '▦&nbsp;Table', title: 'Table', kind: 'block', fields: [{ k: 'grid', type: 'table' }],
    build: v => { const [hd, ...rows] = v.grid; const row = r => '| ' + r.map(c => c.replace(/\|/g, '\\|') || ' ').join(' | ') + ' |';
      return [row(hd), '| ' + hd.map(() => '---').join(' | ') + ' |', ...rows.map(row)].join('\n'); } },
  '|',
  { id: 'link', label: '<span data-icon="link"></span>', title: 'Link', kind: 'inline', fields: [{ k: 'text', type: 'text', label: 'Link text' }, { k: 'url', type: 'text', label: 'URL', def: 'https://' }], build: v => `[${v.text}](${v.url})` },
  { id: 'wiki', label: '[[&nbsp;]]', title: 'Link to note', kind: 'inline', fields: [{ k: 'note', type: 'note', label: 'Note' }, { k: 'alias', type: 'text', label: 'Shown as (optional)', optional: true }],
    build: v => `[[${v.note}${v.alias ? '|' + v.alias : ''}]]` },
  { id: 'img', label: '<span data-icon="image"></span>', title: 'Image', kind: 'block', fields: [{ k: 'alt', type: 'text', label: 'Description', optional: true }, { k: 'url', type: 'text', label: 'Image URL or path', def: 'https://' }], build: v => `![${v.alt}](${v.url})` },
  { id: 'tag', label: '#', title: 'Tag', kind: 'inline', fields: [{ k: 'text', type: 'text', label: 'Tag name' }], build: v => '#' + v.text.replace(/^#/, '').replace(/\s+/g, '-') },
  { id: 'fn', label: '<span>x<sup>1</sup></span>', title: 'Footnote', kind: 'inline', footnote: true,
    fields: [{ k: 'text', type: 'text', label: 'Text' }, { k: 'note', type: 'area', label: 'Footnote' }], build: (v, n) => `${v.text}[^${n}]` },
  { id: 'sup', label: '<span>x<sup>2</sup></span>', title: 'Superscript', kind: 'inline', wrap: ['<sup>', '</sup>'], fields: [{ k: 'text', type: 'text', label: 'Text' }], build: v => `<sup>${v.text}</sup>` },
  { id: 'sub', label: '<span>x<sub>2</sub></span>', title: 'Subscript', kind: 'inline', wrap: ['<sub>', '</sub>'], fields: [{ k: 'text', type: 'text', label: 'Text' }], build: v => `<sub>${v.text}</sub>` },
  { id: 'kbd', label: '<kbd style="font-size:12px;border:1px solid #a98089;border-bottom-width:3px;border-radius:6px;padding:0 5px">⌘</kbd>', title: 'Keyboard key', kind: 'inline', wrap: ['<kbd>', '</kbd>'], fields: [{ k: 'text', type: 'text', label: 'Key' }], build: v => `<kbd>${v.text}</kbd>` },
  { id: 'details', label: '▸&nbsp;Fold', title: 'Collapsible section', kind: 'block', fields: [{ k: 'sum', type: 'text', label: 'Summary' }, { k: 'body', type: 'area', label: 'Hidden content' }],
    build: v => `<details>\n<summary>${v.sum}</summary>\n\n${v.body}\n\n</details>` },
  { id: 'hr', label: '—', title: 'Divider', kind: 'block', fields: [], build: () => '---' },
];

/* Opens the box for a tool. ctx: {appendable:boolean, onInsert(md, {append, footnote})} */
function openTool(tool, ctx) {
  const v = {}, fields = [];
  if (!tool.fields.length) { ctx.onInsert(tool.build(v), {}); return; }
  const preview = h('div.preview');
  let append = false;
  const upd = () => {
    try { const md = tool.build(read(), 1); preview.innerHTML = ''; if (hasText()) preview.append(MD.enhance(h('div.md', { html: MD.render(md) }))); } catch (e) {}
  };
  const hasText = () => tool.fields.every(f => f.optional || !['text', 'area'].includes(f.type) || (v[f.k] || '').trim());
  function read() { fields.forEach(f => f.get && (v[f.k] = f.get())); return v; }
  const body = [];
  let first = true;
  for (const f of tool.fields) {
    v[f.k] = f.def != null ? f.def : '';
    let el, get;
    switch (f.type) {
      case 'text': case 'area': {
        const inp = h(f.type === 'area' ? 'textarea.inp' : 'input.inp', { value: f.def || '', autocomplete: 'off', autocapitalize: f.mono ? 'off' : 'sentences', spellcheck: !f.mono, autofocus: first, 'data-sel': 'no' });
        if (f.mono) inp.classList.add('code');
        if (ctx.selectedText && first) inp.value = ctx.selectedText;
        inp.addEventListener('input', upd);
        if (f.type === 'text') inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
        get = () => inp.value; el = h('div.fld', h('label', f.label), inp); first = false; break;
      }
      case 'seg': {
        const wrap = h('div.chips', f.opts.map((o, i) => h('button.chip' + (o === f.def ? '.on' : ''), {
          text: f.labels ? f.labels[i] : o, on: { click: e => { v[f.k] = o; $$('.chip', wrap).forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on'); upd(); } }
        })));
        el = h('div.fld', f.label ? h('label', f.label) : null, wrap); break;
      }
      case 'select': {
        const s = h('select.inp', f.opts.map(o => h('option', { value: o, text: o || 'plain text', selected: o === f.def })));
        s.addEventListener('change', upd); get = () => s.value; el = h('div.fld', h('label', f.label), s); break;
      }
      case 'toggle': {
        const b = h('button.chip' + (f.def ? '.on' : ''), { text: f.def ? 'On' : 'Off' });
        b.addEventListener('click', () => { v[f.k] = !v[f.k]; b.classList.toggle('on', v[f.k]); b.textContent = v[f.k] ? 'On' : 'Off'; syncToggles(); upd(); });
        el = h('div.toggle-row', h('span', f.label), b); el.dataset.toggle = f.k; break;
      }
      case 'color': { v[f.k] = TOOL_MEM.color || '#ff2a55'; el = colorPicker(v[f.k], c => { v[f.k] = c; TOOL_MEM.color = c; upd(); }); el.dataset.for = 'useColor'; break; }
      case 'size': { v[f.k] = f.def || 24; el = sizeSlider(v[f.k], n => { v[f.k] = n; upd(); }); el.dataset.for = 'useSize'; break; }
      case 'font': {
        v[f.k] = TOOL_MEM.font || 'Great Vibes';
        const btn = h('button.set-row', h('span.k', 'Font'), h('span.v', { style: { fontFamily: `'${v[f.k]}'` } }, v[f.k]), h('span', { 'data-icon': 'chev' }));
        btn.addEventListener('click', async () => { const r = await pickFont('Choose a font', v[f.k]); if (r) { v[f.k] = r; TOOL_MEM.font = r; const s = $('.v', btn); s.textContent = r; s.style.fontFamily = `'${r}'`; upd(); } });
        el = btn; el.dataset.for = 'useFont'; break;
      }
      case 'note': {
        const notes = App.allFiles().filter(x => /\.md$/i.test(x.path)).map(x => x.name.replace(/\.md$/i, ''));
        const s = h('select.inp', notes.length ? notes.map(n => h('option', { value: n, text: n })) : h('option', { value: '', text: 'No notes yet' }));
        s.addEventListener('change', upd); get = () => s.value; el = h('div.fld', h('label', f.label), s); break;
      }
      case 'table': {
        let cols = 3, rows = 2; const grid = h('div.grid-edit'); let cells = [];
        const num = (lab, val, set) => { const i = h('input.inp', { type: 'number', min: 1, max: 8, value: val, style: { width: '80px' } }); i.addEventListener('input', () => { set(Math.max(1, Math.min(8, +i.value || 1))); draw(); }); return h('div.fld', h('label', lab), i); };
        function draw() {
          const old = cells.map(r => r.map(c => c.value));
          grid.innerHTML = ''; grid.style.gridTemplateColumns = `repeat(${cols},minmax(90px,1fr))`; cells = [];
          for (let r = 0; r <= rows; r++) {
            const row = [];
            for (let c = 0; c < cols; c++) {
              const i = h('input.inp' + (r === 0 ? '.th' : ''), { placeholder: r === 0 ? `Header ${c + 1}` : '', value: (old[r] && old[r][c]) || '' });
              i.addEventListener('input', upd); grid.append(i); row.push(i);
            }
            cells.push(row);
          }
        }
        draw(); get = () => cells.map((r, ri) => r.map((c, ci) => c.value.trim() || (ri === 0 ? `Header ${ci + 1}` : '')));
        el = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, h('div', { style: { display: 'flex', gap: '12px' } }, num('Columns', cols, n => cols = n), num('Rows', rows, n => rows = n)), grid);
        break;
      }
    }
    fields.push({ k: f.k, get }); body.push(el);
  }
  function syncToggles() { body.forEach(el => { if (el.dataset && el.dataset.for) el.style.display = v[el.dataset.for] ? '' : 'none'; }); }
  syncToggles();
  if (tool.kind === 'inline' && ctx.appendable) {
    const b = h('button.chip', { text: 'New line' });
    b.addEventListener('click', () => { append = !append; b.classList.toggle('on', append); b.textContent = append ? 'Into selected block' : 'New line'; });
    body.push(h('div.toggle-row', h('span', 'Insert as'), b));
  }
  body.push(h('div.fld', h('label', 'Preview'), preview));
  let m;
  function submit() {
    read();
    if (!hasText()) { toast('Type something first'); return false; }
    ctx.onInsert(tool.build(v, ctx.nextFootnote ? ctx.nextFootnote() : 1), { append, footnote: tool.footnote ? v.note : null, kind: tool.kind });
    m && m.close();
    return false;
  }
  m = modal({ title: tool.title, badge: tool.label, body, actions: [{ label: 'Cancel' }, { label: 'Insert', kind: 'primary', onClick: submit }] });
  upd();
}

function buildToolbar(container, onTool, extras = []) {
  container.innerHTML = '';
  extras.forEach(x => container.append(x));
  TOOLS.forEach(t => {
    if (t === '|') return container.append(h('div.tb.sep'));
    container.append(h('button.tb' + (t.accent ? '.accent' : ''), { html: t.label, title: t.title, on: { click: () => onTool(t) } }));
  });
  hydrateIcons(container);
}
