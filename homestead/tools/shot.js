// Plays the game in a headless browser, checks the main systems and saves screenshots. usage: node shot.js <outdir>
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
(async () => {
  const out = process.argv[2], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message + '\n' + e.stack));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  await p.click('[data-month="3"]'); await p.waitForTimeout(500);
  // without a graphics card frames are slow, so waits are on results, not on the clock
  const until = fn => p.waitForFunction(fn, null, { timeout: 280000, polling: 250 });
  const low = v => p.evaluate(v => H.view.setLow(v), v);
  await p.evaluate(() => { H.view.chosen = true; }); // keep high quality for the pictures
  const shot = n => p.screenshot({ path: `${out}/${n}.png` });
  const hold = async (label, done) => {
    const i = await p.evaluate(label => { const b = [...document.querySelectorAll('#tasks .task')].findIndex(e => e.textContent.includes(label)); return b; }, label);
    if (i < 0) throw new Error('no task ' + label + ' in: ' + await p.textContent('#tasks'));
    await p.keyboard.press('Digit' + (i + 1)); await p.keyboard.down('Space'); await until(done); await p.keyboard.up('Space'); await p.waitForTimeout(150);
  };
  // chop a tree with the keys held, and watch it
  await p.evaluate(() => { const S = H.S; S.x = 72.5; S.y = 120.5; H.setThing(73, 120, { t: 'tree', sp: 'maple' }); });
  await p.waitForTimeout(300);
  await p.keyboard.down('Digit1'); await p.keyboard.up('Digit1');
  await p.keyboard.down('Space'); await until(() => H.work && H.work.progress > .35); await shot('chopping');
  await low(true); await until(() => H.thing(73, 120)?.t !== 'tree'); await p.keyboard.up('Space');
  console.log('tree became:', await p.evaluate(() => H.thing(73, 120).t));
  await p.waitForTimeout(1500);
  await hold('Split', () => H.woodTotal() >= 9);
  await low(false);
  console.log('firewood after splitting:', await p.evaluate(() => H.woodTotal()));
  // build a room piece by piece through the real tasks
  console.log(await p.evaluate(() => {
    const S = H.S; H.give('poles', 60); H.give('logs', 20); H.give('moss', 30); H.give('cord', 5); H.give('glass', 2); H.give('stone', 30); H.give('boughs', 30);
    const run = (id, x, y) => { const t = H.pieceTask(id, x, y); if (t.why) return id + ' ' + x + ',' + y + ': ' + t.why; t.run(); };
    S.x = 64.5; S.y = 112.5; const fails = [];
    for (let y = 115; y < 120; y++) for (let x = 66; x < 72; x++) { H.setThing(x, y, null); const edge = x === 66 || x === 71 || y === 115 || y === 119; const id = !edge ? 'floor' : x === 69 && y === 119 ? 'door' : (x === 68 && y === 119) || (x === 71 && y === 117) ? 'window' : 'logwall'; const f = run(id, x, y); if (f) fails.push(f); }
    S.x = 68.5; S.y = 117.5;
    const roof = H.groundTasks(68, 117).find(t => t.label.startsWith('Roof')); if (roof) roof.run(); else fails.push('no roof task');
    const h = run('hearth', 67, 116); const bd = run('bed', 70, 116);
    const sh = H.shelter();
    return JSON.stringify({ fails, h, bd, roof: sh.roof, size: sh.size, heat: sh.heat, bed: sh.bed });
  }));
  await p.waitForTimeout(400); await shot('inside');
  await p.evaluate(() => { H.S.x = 68.5; H.S.y = 123.5; }); await p.waitForTimeout(300); await shot('house');
  // town, library, books
  await p.evaluate(() => { H.S.x = H.TOWN.x + 4.5; H.S.y = H.TOWN.y + .5; H.S.hour = 11; }); await p.waitForTimeout(500); await shot('town');
  console.log(await p.evaluate(() => {
    const lib = H.land.buildings.find(b => b.kind === 'library'); let n = 0;
    for (let y = lib.y; y < lib.y + lib.h; y++) for (let x = lib.x; x < lib.x + lib.w; x++) for (const t of H.tasksAt(x, y)) if (t.label.startsWith('Borrow')) { t.run(); n++; }
    H.S.x = lib.x + lib.w / 2; H.S.y = lib.y + lib.h - 1.5;
    return 'books borrowed: ' + n;
  }));
  await p.waitForTimeout(400); await shot('library');
  await p.keyboard.press('KeyR'); await p.waitForTimeout(200); await shot('books');
  await p.locator('#menu .act', { hasText: 'Shade Tree' }).click(); await low(true); await until(() => H.knows('auto')); await low(false);
  console.log('auto book read:', await p.evaluate(() => H.knows('auto')));
  // loot every building, then drive
  console.log(await p.evaluate(() => {
    const S = H.S; H.give('screwdriver', 1);
    const car = S.cars[0]; const hw = H.tasksAt(Math.floor(car.x), Math.floor(car.y)).find(t => t.label.startsWith('Hot-wire')); hw.run();
    S.x = car.x; S.y = car.y; let boxes = 0, heavyLeft = 0;
    for (const b of H.land.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) for (const t of H.tasksAt(x, y)) if (t.label.startsWith('Search') && !t.why) { car.x = x + 3; car.y = y; S.x = x; S.y = y; t.run(); boxes++; }
    car.x = H.TOWN.x - 10.5; car.y = H.TOWN.y + .5; S.x = car.x; S.y = car.y - 1;
    H.tasksAt(Math.floor(car.x), Math.floor(car.y)).find(t => t.label.startsWith('Get in')).run();
    return JSON.stringify({ hot: car.hot, boxes, driving: S.driving, inv: S.inv });
  }));
  const x0 = await p.evaluate(() => [H.S.x, H.S.cars[0].fuel]);
  await p.keyboard.down('KeyA'); await p.keyboard.down('KeyW'); await until(() => H.S.cars[0].x < H.TOWN.x - 15);
  await shot('driving');
  await p.keyboard.up('KeyA'); await p.keyboard.up('KeyW');
  console.log('drove from x,fuel', x0, 'to', await p.evaluate(() => [H.S.x, H.S.cars[0].fuel]));
  // night: black without light, then with lamps
  await p.evaluate(() => { const S = H.S; S.driving = -1; S.x = 72.5; S.y = 124.5; S.hour = 22; S.lightOn = false; H.setCell(75, 122, { obj: { t: 'fire' } }); H.addWood('oak', 20, 1); });
  await p.waitForTimeout(300); await shot('night_fire');
  await p.evaluate(() => { H.S.x = 100.5; H.S.y = 120.5; }); await p.waitForTimeout(300); await shot('night_dark');
  await p.keyboard.press('KeyL'); await p.waitForTimeout(300); await shot('night_flashlight');
  // power and plumbing
  console.log(await p.evaluate(() => {
    const S = H.S; for (const id of ['solar', 'plumbing', 'venting']) S.books[id] = { read: 9, done: true };
    for (const k of ['wire', 'pipe', 'stone']) H.give(k, 20); for (const k of ['panel', 'battery', 'controller', 'bulb', 'pump', 'sink']) H.give(k, 1);
    S.x = 64.5; S.y = 112.5; S.hour = 12; const fails = []; for (let y = 114; y < 120; y++) H.setThing(73, y, null);
    for (const [id, x, y] of [['panel', 73, 115], ['battery', 67, 118], ['lamp', 70, 118], ['pump', 73, 118], ['sink', 67, 117]]) { const t = H.pieceTask(id, x, y); if (t.why) fails.push(id + ': ' + t.why); else t.run(); }
    S.weather = 'clear'; H.newDay(); S.x = 68.5; S.y = 117.5; S.stored = 0; S.water = 20; H.drink();
    const charge = S.charge; S.hour = 23; const d = S.day; H.sleep(); H.save();
    return JSON.stringify({ fails, charge, water: S.water, slept: S.day - d, warmth: S.warmth, health: Math.round(S.health) });
  }));
  await p.reload(); await p.click('#continue'); await p.waitForTimeout(300);
  console.log('after reload:', await p.evaluate(() => JSON.stringify({ sh: H.shelter(), knows: H.knows('solar'), panels: H.objects('panel').length, car: H.S.cars[0].hot }, (k, v) => k === 'room' ? undefined : v)));
  await p.setViewportSize({ width: 390, height: 760 }); await p.waitForTimeout(400); await shot('phone');
  console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no page errors');
  await b.close();
})();
