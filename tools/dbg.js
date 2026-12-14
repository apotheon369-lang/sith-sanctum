const puppeteer = require('puppeteer-core');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'], headless: true });
  const p = await b.newPage();
  await p.setViewport({ width: 400, height: 860 });
  p.on('pageerror', e => console.log('PAGEERR ' + e.message));
  await p.goto('file:///root/sith-sanctum/app/assets/index.html'); await wait(800);
  // 1 source wrap
  await p.evaluate(() => { App.openFile('Welcome.md', 'source'); });
  console.log(await p.evaluate(() => { const t = App.ta; const i = t.value.indexOf('[[Ideas]]'); t.focus(); t.setSelectionRange(i, i + 9); const r = [t.selectionStart, t.selectionEnd, t.value.slice(t.selectionStart, t.selectionEnd)]; App.useTool(TOOLS.find(x => x.id === 'b')); return JSON.stringify(r) + ' ' + Layers.open + ' ' + App.src.includes('**[[Ideas]]**'); }));
  // 2 create
  await p.evaluate(() => { Layers.close(); App.create('folder', ''); }); await wait(300);
  console.log(await p.evaluate(() => $$('.modal input').length + ' ' + $$('.modal-f .btn').map(b => b.textContent).join('|')));
  await p.evaluate(() => { const i = $$('.modal input').pop(); i.value = 'Holocrons'; $$('.modal-f .btn.primary').pop().click(); }); await wait(400);
  console.log('folder', await p.evaluate(() => FS.exists('Holocrons')));
  // 3 drag
  await p.evaluate(() => App.openFile('Boards/Tasks.md')); await wait(600);
  const from = await p.evaluate(() => { const r = $$('.kcard')[0].getBoundingClientRect(); return [r.x + 40, r.y + 20]; });
  const to = await p.evaluate(() => { const r = $$('.lane')[1].getBoundingClientRect(); return [r.x + 40, r.y + 80]; });
  console.log(from, to);
  await p.mouse.move(...from); await p.mouse.down(); await wait(400);
  console.log('ghost', await p.evaluate(() => !!$('.kcard.ghost')));
  await p.mouse.move(from[0] + 20, from[1] + 10, { steps: 3 }); await p.mouse.move(...to, { steps: 8 }); await wait(100);
  console.log('drop lane', await p.evaluate(() => $$('.lane.drop').length), await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.className; }, to));
  await b.close();
})();
