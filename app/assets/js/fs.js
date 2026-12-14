/* fs.js — storage. On the phone: the Java bridge writing to
   /sdcard/Documents/SITH SANCTUM. In a plain browser: localStorage (for testing). */
'use strict';
const FS = (() => {
  const N = window.Native;
  if (N) {
    return {
      native: true,
      root: () => N.rootPath(),
      hasAccess: () => N.hasAccess(),
      requestAccess: () => N.requestAccess(),
      tree: () => JSON.parse(N.tree() || '[]'),
      read: p => { const r = N.read(p); return r == null ? null : r; },
      write: (p, t) => N.write(p, t),
      mkdir: p => N.mkdir(p),
      remove: p => N.remove(p),
      rename: (a, b) => N.rename(a, b),
      exists: p => N.exists(p),
    };
  }
  const KEY = 'sanctum.mockfs';
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{"files":{},"dirs":[]}');
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  const parent = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
  return {
    native: false,
    root: () => 'Documents/SITH SANCTUM (browser preview)',
    hasAccess: () => true, requestAccess() {},
    tree() {
      const d = load(), root = [], dirs = { '': root };
      const ensure = p => {
        if (dirs[p]) return dirs[p];
        const arr = ensure(parent(p)), node = { name: p.split('/').pop(), path: p, dir: true, children: [] };
        arr.push(node); return (dirs[p] = node.children);
      };
      d.dirs.forEach(ensure);
      Object.entries(d.files).forEach(([p, f]) => ensure(parent(p)).push({ name: p.split('/').pop(), path: p, dir: false, size: f.t.length, mtime: f.m }));
      return root;
    },
    read: p => { const f = load().files[p]; return f ? f.t : null; },
    write(p, t) { const d = load(); d.files[p] = { t, m: Date.now() }; let q = parent(p); while (q) { if (!d.dirs.includes(q)) d.dirs.push(q); q = parent(q); } save(d); return true; },
    mkdir(p) { const d = load(); if (!d.dirs.includes(p)) d.dirs.push(p); save(d); return true; },
    remove(p) {
      const d = load();
      Object.keys(d.files).forEach(k => { if (k === p || k.startsWith(p + '/')) delete d.files[k]; });
      d.dirs = d.dirs.filter(k => k !== p && !k.startsWith(p + '/')); save(d); return true;
    },
    rename(a, b) {
      const d = load(), files = {};
      Object.entries(d.files).forEach(([k, v]) => { files[k === a ? b : k.startsWith(a + '/') ? b + k.slice(a.length) : k] = v; });
      d.files = files; d.dirs = d.dirs.map(k => k === a ? b : k.startsWith(a + '/') ? b + k.slice(a.length) : k);
      save(d); return true;
    },
    exists(p) { const d = load(); return !!d.files[p] || d.dirs.includes(p); },
  };
})();
