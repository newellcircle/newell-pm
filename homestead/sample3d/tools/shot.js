// Renders the sample in a headless browser and saves screenshots. usage: node tools/shot.js <outdir>
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
(async () => {
  const out = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  await p.goto('file://' + path.resolve(__dirname, '../index.html'), { timeout: 120000 });
  await p.waitForFunction(() => window.sample, null, { timeout: 120000 });
  const shot = async (name, fn) => { await p.evaluate(fn); await p.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); };
  await shot('summer', () => { sample.paused = true; sample.run(1); });
  await shot('chop', () => { const s = sample.state; s.x = 2.9; s.z = 3.3; sample.key('Space', true); sample.run(2.35); });
  await shot('felled', () => { sample.run(11); sample.key('Space', false); sample.run(.5); });
  await shot('fall', () => { sample.state.x = .5; sample.state.z = 2; sample.setSeason('fall'); sample.run(1); });
  await shot('winter', () => { sample.setSeason('winter'); sample.run(1); });
  await shot('night', () => { sample.setSeason('fall'); sample.state.wantNight = true; sample.state.face = -.9; sample.run(4); });
  console.log(errs.length ? [...new Set(errs)].slice(0, 8).join('\n') : 'no page errors');
  await b.close();
})();
