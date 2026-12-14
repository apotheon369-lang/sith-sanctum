const puppeteer = require('puppeteer-core');
const OUT = process.argv[2];
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'], headless: true });
  const p = await b.newPage();
  await p.setViewport({ width: 400, height: 860, deviceScaleFactor: 2 });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.goto('file:///root/sith-sanctum/app/assets/index.html'); await wait(1000);
  const ok = (name, cond) => console.log((cond ? 'PASS ' : 'FAIL ') + name);

  // read-mode task toggle writes source
  await p.evaluate(() => App.openFile('Welcome.md', 'read')); await wait(300);
  await p.evaluate(() => $$('.md input[type=checkbox]')[0].click()); await wait(700);
  ok('task toggle saved', (await p.evaluate(() => FS.read('Welcome.md'))).includes('- [x] Open **Edit**'));

  // source mode: select text + Bold wraps
  await p.evaluate(() => { App.mode = 'source'; App.render(); const t = App.ta; const i = t.value.indexOf('Ideas'); t.focus(); t.setSelectionRange(i - 2, i + 7); App.useTool(TOOLS.find(x => x.id === 'b')); });
  await wait(700);
  ok('source wrap', (await p.evaluate(() => FS.read('Welcome.md'))).includes('**[[Ideas]]**'));

  // undo in edit mode
  await p.evaluate(() => { App.mode = 'edit'; App.render(); App.deleteBlock(0); }); await wait(100);
  const afterDel = await p.evaluate(() => App.src.startsWith('# Welcome'));
  await p.evaluate(() => App.doUndo()); await wait(100);
  ok('delete+undo block', !afterDel && (await p.evaluate(() => App.src.startsWith('# Welcome'))));

  // footnote tool
  await p.evaluate(() => App.useTool(TOOLS.find(t => t.id === 'fn'))); await wait(300);
  await p.keyboard.type('Sith code');
  await p.evaluate(() => { const ta = $('.modal textarea'); ta.value = 'Peace is a lie'; ta.dispatchEvent(new Event('input')); $$('.modal-f .btn.primary').pop().click(); }); await wait(700);
  const src = await p.evaluate(() => FS.read('Welcome.md'));
  ok('footnote', /Sith code\[\^2\]/.test(src) && src.includes('[^2]: Peace is a lie'));

  // create note + folder, rename, delete
  await p.evaluate(() => { App.create('folder', ''); }); await wait(300);
  await p.evaluate(() => { const i = $('.modal input'); i.value = 'Holocrons'; $$('.modal-f .btn.primary').pop().click(); }); await wait(400);
  await p.evaluate(() => { App.create('note', 'Holocrons'); }); await wait(300);
  await p.evaluate(() => { const i = $('.modal input'); i.value = 'Rule of Two'; $$('.modal-f .btn.primary').pop().click(); }); await wait(600);
  ok('create in folder', await p.evaluate(() => FS.exists('Holocrons/Rule of Two.md') && App.file === 'Holocrons/Rule of Two.md' && App.mode === 'edit'));
  await p.evaluate(() => { App.renameItem({ path: 'Holocrons/Rule of Two.md', dir: false, name: 'Rule of Two.md' }); }); await wait(300);
  await p.evaluate(() => { const i = $('.modal input'); i.value = 'Holocrons/Rule of One'; $$('.modal-f .btn.primary').pop().click(); }); await wait(500);
  ok('rename', await p.evaluate(() => FS.exists('Holocrons/Rule of One.md') && App.file === 'Holocrons/Rule of One.md'));
  await p.evaluate(() => { App.deleteItem({ path: 'Holocrons', dir: true, name: 'Holocrons' }); }); await wait(300);
  await p.evaluate(() => $$('.modal-f .btn.danger').pop().click()); await wait(500);
  ok('delete folder', await p.evaluate(() => !FS.exists('Holocrons/Rule of One.md') && !FS.exists('Holocrons') && App.file === null));

  // board: mouse drag card from To Do to Doing
  await p.evaluate(() => App.openFile('Boards/Tasks.md')); await wait(600);
  const from = await p.evaluate(() => { const r = $$('.kcard')[0].getBoundingClientRect(); return [r.x + 40, r.y + 20]; });
  const to = await p.evaluate(() => { const r = $$('.lane')[1].getBoundingClientRect(); return [r.x + 40, r.y + 80]; });
  await p.mouse.move(...from); await p.mouse.down(); await wait(400);
  await p.mouse.move(from[0] + 20, from[1] + 10, { steps: 3 }); await p.mouse.move(...to, { steps: 8 }); await wait(100);
  await p.screenshot({ path: `${OUT}/20-drag.png` });
  await p.mouse.up(); await wait(700);
  const bsrc = await p.evaluate(() => FS.read('Boards/Tasks.md'));
  ok('board drag', /## Doing\n\n- \[ \] Hold a card/.test(bsrc));
  ok('board still a board', await p.evaluate(() => Board.isBoard(FS.read('Boards/Tasks.md'))));

  // canvas: add card, connect two nodes
  await p.evaluate(() => App.openFile('Canvases/Map.canvas')); await wait(700);
  const nodes = await p.evaluate(() => $$('.cv-node').map(n => { const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  await p.mouse.click(...nodes[0]); await wait(300);
  await p.evaluate(() => $$('.cv-hud button')[1].click()); await wait(200);
  await p.mouse.click(...nodes[1]); await wait(700);
  const cv = JSON.parse(await p.evaluate(() => FS.read('Canvases/Map.canvas')));
  ok('canvas connect', cv.edges.length === 1);
  // drag node
  await p.mouse.move(...nodes[1]); await p.mouse.down(); await p.mouse.move(nodes[1][0] + 60, nodes[1][1] + 80, { steps: 6 }); await p.mouse.up(); await wait(700);
  const cv2 = JSON.parse(await p.evaluate(() => FS.read('Canvases/Map.canvas')));
  ok('canvas drag', cv2.nodes[1].y !== cv.nodes[1].y);
  await p.screenshot({ path: `${OUT}/21-canvas-edge.png` });

  // back handling
  ok('back closes file', await p.evaluate(() => App.back() === true && App.file === null));
  ok('back at home exits', await p.evaluate(() => App.back() === false));
  console.log(errs.join('\n') || 'NO ERRORS');
  await b.close();
})();
