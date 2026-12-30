// Plays the game in a headless browser and saves screenshots. usage: node shot.js <outdir>
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  await p.screenshot({ path: out + '/title.png' });
  await p.click('[data-month="3"]');
  await p.waitForTimeout(800);
  await p.screenshot({ path: out + '/start.png' });
  await p.keyboard.press('KeyE'); await p.waitForTimeout(200);
  await p.screenshot({ path: out + '/here.png' });
  await p.keyboard.press('Escape');
  // click around the map and use whatever menus appear
  for (let i = 0; i < 40; i++) {
    await p.mouse.click(250 + Math.random() * 780, 150 + Math.random() * 450);
    await p.waitForTimeout(250);
    const acts = await p.$$('#menu:not([hidden]) .act:not([disabled])');
    if (acts.length) { await acts[Math.floor(Math.random() * acts.length)].click(); await p.waitForTimeout(900); }
  }
  // stage a homestead to check how it looks in each season
  for (const [name, month, hour, weather, snow] of [['summer', 6, 13, 'clear', 0], ['fall', 9, 17, 'clear', 0], ['winternight', 0, 20, 'snow', 1]]) {
    await p.evaluate(([month, hour, weather, snow]) => {
      const S = H.S; S.over = false; S.health = 100; S.warmth = 100;
      document.getElementById('menu').hidden = true;
      S.startMonth = month; S.day = 4; S.hour = hour; S.weather = weather; S.snow = snow; S.x = 70.5; S.y = 70.5; S.builds = []; S.plots = [];
      const add = (id, x, y) => S.builds.push({ id, x, y, work: 99, done: true });
      add('cabin', 68, 68); add('fire', 71, 68); add('woodshed', 68, 71); add('smoker', 73, 70); add('cellar', 66, 70);
      for (let i = 0; i < 4; i++) S.plots.push({ x: 71 + i, y: 73, crop: ['corn', 'squash', 'kale', 'potatoes'][i], age: 20, wet: 1, weeds: 0, dead: false });
      H.addWood('oak', 60, 1);
      H.animals = [{ type: 'deer', x: 75, y: 67, t: 99, dx: 0, dy: 0, flee: 0, face: -1 }];
    }, [month, hour, weather, snow]);
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${name}.png` });
  }
  console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no page errors');
  await b.close();
})();
