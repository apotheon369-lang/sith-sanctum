/* md.js — markdown rendering: GFM + footnotes + ==highlight== + [[wikilinks]] + #tags + callouts */
'use strict';
const MD = (() => {
  const highlightExt = {
    name: 'mark', level: 'inline',
    start(src) { const i = src.indexOf('=='); return i < 0 ? undefined : i; },
    tokenizer(src) {
      const m = /^==(?=\S)([\s\S]*?\S)==/.exec(src);
      if (m) return { type: 'mark', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) };
    },
    renderer(t) { return '<mark>' + this.parser.parseInline(t.tokens) + '</mark>'; },
  };
  const wikiExt = {
    name: 'wikilink', level: 'inline',
    start(src) { const i = src.indexOf('[['); return i < 0 ? undefined : i; },
    tokenizer(src) {
      const m = /^\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/.exec(src);
      if (m) return { type: 'wikilink', raw: m[0], target: m[1].trim(), alias: (m[2] || m[1]).trim() };
    },
    renderer(t) { return `<a class="wikilink" href="#" data-note="${esc(t.target)}">${esc(t.alias)}</a>`; },
  };
  const tagExt = {
    name: 'tag', level: 'inline',
    start(src) { const m = /(^|\s)#[A-Za-z_][\w/-]*/.exec(src); return m ? m.index + m[1].length : undefined; },
    tokenizer(src) {
      const m = /^#([A-Za-z_][\w/-]*)/.exec(src);
      if (m) return { type: 'tag', raw: m[0], tag: m[1] };
    },
    renderer(t) { return `<span class="tag">#${esc(t.tag)}</span>`; },
  };
  const full = new marked.Marked({ gfm: true, breaks: true });
  full.use(markedFootnote());
  full.use({ extensions: [highlightExt, wikiExt, tagExt] });
  const inlineOnly = new marked.Marked({ gfm: true, breaks: true });
  inlineOnly.use({ extensions: [highlightExt, wikiExt, tagExt] });
  const plain = new marked.Marked({ gfm: true });   // lexing only, keeps raw text intact

  const PURIFY = { ADD_ATTR: ['data-note', 'target', 'open'], ADD_TAGS: ['details', 'summary', 'mark', 'u', 'kbd'], FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'] };
  const clean = html => DOMPurify.sanitize(html, PURIFY);

  const FRONT = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
  function splitFront(src) {
    const m = FRONT.exec(src || '');
    return m ? { front: m[0], props: m[1], body: src.slice(m[0].length) } : { front: '', props: '', body: src || '' };
  }
  function render(src) { return clean(full.parse(src || '')); }
  function inline(src) { return clean(inlineOnly.parseInline(src || '')); }

  /* split body into top-level blocks whose raw text joins back exactly */
  function blocks(body) {
    let toks;
    try { toks = plain.lexer(body); } catch (e) { toks = null; }
    let out = [];
    if (toks) {
      for (const t of toks) {
        if (t.type === 'space' && out.length) { out[out.length - 1].raw += t.raw; continue; }
        out.push({ raw: t.raw, type: t.type });
      }
    }
    if (!toks || out.map(b => b.raw).join('') !== body) {
      // fallback: split on blank lines
      out = [];
      const parts = body.split(/(\n{2,})/);
      for (let i = 0; i < parts.length; i += 2) {
        const raw = parts[i] + (parts[i + 1] || '');
        if (raw) out.push({ raw, type: 'paragraph' });
      }
    }
    return out;
  }

  const CALLOUT_ICON = { note: 'edit', info: 'info', tip: 'bulb', success: 'check', check: 'check', warning: 'alert', caution: 'alert', danger: 'flame', error: 'flame', bug: 'bug', question: 'help', quote: 'quote', example: 'list', abstract: 'list', sith: 'flame' };

  /* post-render: callouts, code highlight, tables, tasks */
  function enhance(el, { onWiki, onTask } = {}) {
    $$('blockquote', el).forEach(bq => {
      const p = bq.firstElementChild;
      if (!p || p.tagName !== 'P') return;
      const m = /^\[!(\w+)\]([+-]?)[ \t]*([^\n<]*)(?:<br>\n?|\n|$)/i.exec(p.innerHTML);
      if (!m) return;
      const type = m[1].toLowerCase();
      p.innerHTML = p.innerHTML.slice(m[0].length);
      if (!p.innerHTML.trim()) p.remove();
      const title = m[3].trim() || type.charAt(0).toUpperCase() + type.slice(1);
      const box = h('div.callout', { 'data-type': type },
        h('div.callout-t', h('span', { html: icon(CALLOUT_ICON[type] || 'info') , 'data-icon': '' }), h('span', title)),
        h('div.callout-b', ...Array.from(bq.childNodes)));
      bq.replaceWith(box);
    });
    $$('pre code', el).forEach(c => {
      const lang = (/language-([\w+-]+)/.exec(c.className) || [])[1];
      try {
        if (lang && hljs.getLanguage(lang)) c.innerHTML = hljs.highlight(c.textContent, { language: lang }).value;
        else if (c.textContent.length < 4000) c.innerHTML = hljs.highlightAuto(c.textContent).value;
      } catch (e) {}
      if (lang) c.parentElement.prepend(h('span.lang', lang));
    });
    $$('table', el).forEach(t => { if (!t.parentElement.classList.contains('table-wrap')) { const w = h('div.table-wrap'); t.replaceWith(w); w.append(t); } });
    $$('a[href]', el).forEach(a => {
      if (a.classList.contains('wikilink')) {
        a.addEventListener('click', e => { e.preventDefault(); onWiki && onWiki(a.dataset.note); });
      } else if (!a.getAttribute('href').startsWith('#')) a.setAttribute('target', '_blank');
    });
    const boxes = $$('input[type=checkbox]', el);
    boxes.forEach((cb, i) => {
      const li = cb.closest('li');
      if (li) { li.classList.add('task'); li.classList.toggle('done', cb.checked); }
      if (onTask) { cb.disabled = false; cb.addEventListener('change', () => { li && li.classList.toggle('done', cb.checked); onTask(i, cb.checked); }); }
    });
    return el;
  }

  /* flip the i-th task checkbox in source text (skips fenced code) */
  function toggleTask(src, index, checked) {
    let n = -1, inFence = false;
    return src.split('\n').map(line => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      if (inFence) return line;
      return line.replace(/^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/, (all, a, x, b) => (++n === index ? a + (checked ? 'x' : ' ') + b : all));
    }).join('\n');
  }

  function propsHtml(props) {
    return props.split('\n').filter(l => l.trim()).map(l => `<span>${esc(l.trim())}</span>`).join('');
  }

  return { render, inline, splitFront, blocks, enhance, toggleTask, propsHtml, clean };
})();
