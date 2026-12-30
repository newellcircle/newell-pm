'use strict';
// People (and coyotes): who is around, how they feel about you, how they move and fight.
(function () {
  const G = window.G;
  const FIRST = 'Alex Sam Jordan Casey Riley Morgan Taylor Jamie Robin Quinn Avery Drew Rowan Hayden Parker Reese Skyler Emery Finley Harper Dana Lee Kit Noor Ari Devon Frankie Sage Blair Shay'.split(' ');
  const INITIAL = 'ABCDEFGHKLMNPRSTW';

  // How far the town has slid. 0 on the first day, rising steadily.
  G.desperation = () => Math.min(.5, (G.S.day - 1) * .016);

  G.hostility = function (n) {
    return n.trait + G.desperation() + (n.raider ? .5 : 0) - n.attitude / 100 - G.S.reputation / 250;
  };
  G.mood = function (n) {
    if (n.recruited) return 'friend';
    if (n.angry) return 'hostile';
    const h = G.hostility(n);
    return h < .42 ? 'cooperative' : h < .72 ? 'wary' : 'hostile';
  };
  G.MOOD_COLOR = { friend: '#4fd1c5', cooperative: '#68d391', wary: '#f6e05e', hostile: '#fc8181' };

  function makeNPC(id, x, y, rng, raider) {
    const day = G.S.day;
    const armed = rng() < .22 + G.desperation() + (raider ? .5 : 0);
    const pool = day > 10 ? ['bat', 'kitchen_knife', 'crowbar', 'axe', 'hunting_knife', 'pitchfork'] : ['bat', 'kitchen_knife', 'golf_club', 'hockey_stick'];
    let weapon = armed ? pool[Math.floor(rng() * pool.length)] : null;
    if (armed && day > 14 && rng() < .08) weapon = 'shotgun';
    const inv = [];
    const goods = ['can_beans', 'can_soup', 'granola', 'bandage', 'batteries', 'matches', 'bottle', 'painkillers', 'cloth', 'nails', 'chocolate', 'duct_tape', 'water_tabs', 'antibiotics', 'seeds', 'firewood'];
    const count = 1 + Math.floor(rng() * 4);
    for (let i = 0; i < count; i++) {
      const s = G.makeStack(goods[Math.floor(rng() * goods.length)], 1 + Math.floor(rng() * 2), day);
      if (s.id === 'bottle') s.u = 1;
      inv.push(s);
    }
    return { id, name: FIRST[Math.floor(rng() * FIRST.length)] + ' ' + INITIAL[Math.floor(rng() * INITIAL.length)] + '.',
      x, y, hx: x, hy: y, hp: 80 + rng() * 30, trait: rng() < .15 ? -.2 + rng() * .12 : rng() * .68, // a few people stay kind no matter what
      attitude: 0, weapon, inv, raider: !!raider,
      state: 'idle', t: 0, cd: 0, face: rng() * 6.28, path: null, shirt: `hsl(${Math.floor(rng() * 360)},45%,${35 + Math.floor(rng() * 25)}%)` };
  }

  function openSpot(x, y, r, rng) {
    for (let i = 0; i < 30; i++) {
      const tx = Math.floor(x + (rng() - .5) * r * 2), ty = Math.floor(y + (rng() - .5) * r * 2);
      if (!G.world.solid(tx, ty, 0, 0) && !G.world.own(tx, ty)) return [tx + .5, ty + .5];
    }
    return null;
  }

  // A stranger who has come looking for the player.
  G.spawnRaider = function (x, y) {
    const S = G.S;
    const n = makeNPC('x' + (++S.nextId), x, y, Math.random, true);
    n.state = 'hunt'; n.hx = S.player.x; n.hy = S.player.y;
    S.npcs.push(n);
    return n;
  };

  // Keep the neighbourhood around the player populated with residents of real houses.
  let tick = 0;
  G.populate = function () {
    const S = G.S, P = S.player, w = G.world;
    S.npcs = S.npcs.filter(n => {
      if (n.recruited) return true;
      const far = Math.hypot(n.x - P.x, n.y - P.y) > 140;
      if (far && (n.attitude || n.angry) && !n.raider) S.known[n.id] = n;
      return !far && n.hp > 0;
    });
    const thinning = Math.max(.5, 1 - S.day * .01); // people leave or die
    for (const b of w.bs) {
      if (b.d.k !== 'house' && b.d.k !== 'apartment') continue;
      const dist = Math.hypot(b.cx - P.x, b.cy - P.y);
      if (dist > 110 || b.i === S.homeId) continue;
      const id = 'r' + b.i;
      if (S.gone[id] || S.npcs.some(n => n.id === id)) continue;
      if (G.hash(b.i, 3, w.seed) > .45 * thinning) continue;
      if (dist < 28 && !G.firstFill) continue;
      const rng = G.rngFor(w.seed, b.i, 99);
      let n = S.known[id];
      if (!n) {
        const spot = openSpot(b.cx, b.cy, 14, rng);
        if (!spot) continue;
        n = makeNPC(id, spot[0], spot[1], rng);
      }
      S.npcs.push(n);
      if (S.npcs.length > 18) break;
    }
    G.firstFill = false;

    // drifters and raiders show up more often as time goes on
    if (++tick % 8 === 0 && S.day > 4) {
      const chance = Math.min(.3, (S.day - 4) * .012) * (G.isNight() ? 1.6 : 1) + (S.generatorOn ? .2 : 0);
      if (Math.random() < chance && S.npcs.filter(n => n.raider).length < 1 + Math.floor(S.day / 10)) {
        const a = Math.random() * 6.28;
        const spot = openSpot(P.x + Math.cos(a) * 45, P.y + Math.sin(a) * 45, 8, Math.random);
        if (spot) G.spawnRaider(spot[0], spot[1]);
      }
    }
    // coyotes in the dark
    if (tick % 10 === 0 && G.isNight() && G.world.own(P.x | 0, P.y | 0) === 0 && S.animals.length < 2 && Math.random() < .06) {
      const a = Math.random() * 6.28;
      const spot = openSpot(P.x + Math.cos(a) * 25, P.y + Math.sin(a) * 25, 6, Math.random);
      if (spot) S.animals.push({ x: spot[0], y: spot[1], hp: 35, cd: 0, face: 0, flee: 0 });
    }
  };

  function step(n, tx, ty, speed, dt) {
    const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
    if (d < .05) return true;
    const mx = dx / d * Math.min(d, speed * dt), my = dy / d * Math.min(d, speed * dt);
    n.face = Math.atan2(dy, dx);
    let moved = false;
    if (!G.blocked(n.x + mx, n.y, 0, 0)) { n.x += mx; moved = true; }
    if (!G.blocked(n.x, n.y + my, 0, 0)) { n.y += my; moved = true; }
    return !moved;
  }

  function travel(n, tx, ty, speed, dt) {
    const w = G.world, O = G.O;
    n.repath = (n.repath || 0) - dt;
    if (n.repath <= 0 || !n.path) {
      n.path = w.path(n.x, n.y, tx, ty, 700);
      n.repath = .6 + Math.random() * .4;
    }
    const next = n.path[0];
    if (!next) return step(n, tx, ty, speed, dt);
    const o = w.obj(next[0], next[1], 0, 0);
    if (o === O.door) { w.set(next[0], next[1], 0, O.open); G.noise(next[0], next[1], 6); }
    if (o === O.barred) { // batter through a barricade
      n.face = Math.atan2(next[1] + .5 - n.y, next[0] + .5 - n.x);
      if (n.cd <= 0) { n.cd = 1.5; G.damageBarrier(next[0], next[1], 12 + (n.weapon ? G.ITEMS[n.weapon].dmg / 2 : 4)); }
      return false;
    }
    step(n, next[0] + .5, next[1] + .5, speed, dt);
    if (Math.hypot(next[0] + .5 - n.x, next[1] + .5 - n.y) < .3) n.path.shift();
    return false;
  }

  G.canSee = function (n) {
    const S = G.S, P = S.player;
    if (P.floor) return false;
    const d = Math.hypot(P.x - n.x, P.y - n.y);
    let range = G.isNight() ? (S.lightOn ? 20 : 8) : 20;
    if (P.sneaking) range *= .55 - Math.min(.2, G.level('sneaking') * .025);
    if (d > range) return false;
    let diff = Math.atan2(P.y - n.y, P.x - n.x) - n.face;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) > 1.3 && d > 2.5) return false;
    return G.world.los(n.x, n.y, P.x, P.y, 0, 0);
  };

  G.noise = function (x, y, radius) {
    const S = G.S;
    if (!S) return;
    for (const n of S.npcs) {
      if (n.recruited || n.state === 'flee' || Math.hypot(n.x - x, n.y - y) > radius) continue;
      n.face = Math.atan2(y - n.y, x - n.x);
      if (G.mood(n) === 'hostile' && radius > 8) { n.state = 'hunt'; n.hx = x; n.hy = y; n.path = null; }
    }
    if (radius > 40) for (const a of S.animals) a.flee = 8;
  };

  function strike(n, P) {
    const def = n.weapon ? G.ITEMS[n.weapon] : null;
    n.cd = def ? def.spd + .5 : 1.3;
    n.swing = .25;
    if (Math.random() < (P.moving && P.running ? .35 : .65)) {
      const dmg = (def ? def.dmg : 7) * (.35 + Math.random() * .35);
      G.hurt(dmg, def ? (def.blade ? 'cut' : def.gun ? 'gunshot' : 'bruise') : 'bruise', n.name);
    }
  }

  G.updateActors = function (dt) {
    const S = G.S, P = S.player, w = G.world;
    for (const n of S.npcs) {
      n.cd -= dt; n.t -= dt; n.swing = Math.max(0, (n.swing || 0) - dt);
      const d = Math.hypot(P.x - n.x, P.y - n.y);
      if (n.recruited) {
        if (n.order === 'guard') {
          if (Math.hypot(n.hx - n.x, n.hy - n.y) > 2) travel(n, n.hx, n.hy, 2.4, dt);
        } else if (d > 2.6) travel(n, P.x, P.y, d > 9 ? 5 : 3, dt);
        if (d > 70 && n.order !== 'guard') { n.x = P.x + .3; n.y = P.y + .3; }
        const foe = S.npcs.find(e => !e.recruited && e.angry && e.hp > 0 && Math.hypot(e.x - n.x, e.y - n.y) < 1.8);
        if (foe && n.cd <= 0) { n.cd = 1.2; n.swing = .25; G.damageNPC(foe, (n.weapon ? G.ITEMS[n.weapon].dmg : 8) * .7, false); }
        continue;
      }
      const sees = d < 24 && G.canSee(n);
      const mood = G.mood(n);
      if (n.state === 'flee') {
        step(n, n.x + (n.x - P.x), n.y + (n.y - P.y), 3.6, dt);
        if (n.t <= 0 || d > 40) n.state = 'idle';
        continue;
      }
      if (mood === 'hostile') {
        if (sees) { n.hx = P.x; n.hy = P.y; if (n.state !== 'fight' && n.state !== 'demand') { n.state = !n.angry && !n.asked && Math.random() < .6 ? 'demand' : 'fight'; n.t = 6; } }
        if (n.state === 'demand') {
          if (d > 2.2) travel(n, P.x, P.y, 2.6, dt);
          else if (!G.ui.modal()) { n.asked = true; G.ui.talk(n, true); n.state = 'wait'; n.t = 4; }
          if (n.t <= 0 && d > 14) n.state = 'idle';
        } else if (n.state === 'wait') {
          if (!G.ui.modal() && n.t <= 0) { n.state = 'fight'; n.angry = true; }
        } else if (n.state === 'fight' || n.state === 'hunt') {
          const gun = n.weapon && G.ITEMS[n.weapon].gun;
          if (sees && gun && d < 11) {
            n.face = Math.atan2(P.y - n.y, P.x - n.x);
            if (n.cd <= 0) { n.cd = 3; n.swing = .15; G.noise(n.x, n.y, 60); G.ui.log(`${n.name} fires at you!`, 'bad'); if (Math.random() < .35) G.hurt(20 + Math.random() * 25, 'gunshot', n.name); }
          } else if (d < 1.4 && !P.floor) {
            n.face = Math.atan2(P.y - n.y, P.x - n.x);
            if (n.cd <= 0) strike(n, P);
          } else {
            travel(n, sees ? P.x : n.hx, sees ? P.y : n.hy, n.state === 'fight' ? 3.4 : 2.2, dt);
            if (!sees && Math.hypot(n.hx - n.x, n.hy - n.y) < 1.5) { n.state = 'idle'; n.hx = n.x; n.hy = n.y; }
          }
          continue;
        }
        if (n.state !== 'idle') continue;
      } else if (n.state === 'fight' || n.state === 'hunt' || n.state === 'demand' || n.state === 'wait') n.state = 'idle';

      // wander near home; friendly ones come over to say hello
      if (mood === 'cooperative' && sees && !n.greeted && d < 9) {
        if (d > 2) travel(n, P.x, P.y, 2, dt);
        else { n.greeted = true; G.ui.log(`${n.name}: "Hey! You doing all right? Come talk." (press E)`, 'good'); }
        continue;
      }
      if (d < 3 && sees) { n.face = Math.atan2(P.y - n.y, P.x - n.x); continue; }
      if (n.t <= 0) {
        n.t = 3 + Math.random() * 7;
        n.goal = Math.random() < .5 ? openSpot(n.hx, n.hy, 9, Math.random) : null;
        n.face += (Math.random() - .5) * 2;
      }
      if (n.goal && step(n, n.goal[0], n.goal[1], 1.1, dt)) n.goal = null;
    }
    S.npcs = S.npcs.filter(n => n.hp > 0);

    for (const a of S.animals) {
      a.cd -= dt; a.flee -= dt;
      const d = Math.hypot(P.x - a.x, P.y - a.y);
      if (a.flee > 0 || !G.isNight()) step(a, a.x + (a.x - P.x), a.y + (a.y - P.y), 5, dt);
      else if (d < 1.2 && !P.floor) { if (a.cd <= 0) { a.cd = 2; G.hurt(5 + Math.random() * 7, 'bite', 'a coyote'); a.flee = Math.random() < .5 ? 5 : 0; } }
      else if (d < 18) step(a, P.x, P.y, 3.2, dt);
      if (d > 60) a.hp = 0;
    }
    S.animals = S.animals.filter(a => a.hp > 0);
  };

  G.damageNPC = function (n, dmg, byPlayer) {
    const S = G.S;
    n.hp -= dmg;
    n.hit = .2;
    if (byPlayer) {
      if (!n.angry && G.mood(n) !== 'hostile' && !n.raider) { S.reputation -= 20; G.ui.log('Attacking someone peaceful will get around.', 'bad'); }
      n.angry = true; n.recruited = false; n.attitude = -80;
      if (n.hp > 0) n.state = 'fight';
    }
    if (n.hp <= 0) {
      S.gone[n.id] = 1; delete S.known[n.id];
      const drops = n.inv.slice();
      if (n.weapon) drops.push(G.makeStack(n.weapon, 1, S.day));
      S.drops.push({ x: n.x | 0, y: n.y | 0, items: drops, name: n.name });
      G.ui.log(`${n.name} is dead. Their things are on the ground.`, 'bad');
      if (byPlayer) S.stats.kills++;
    } else if (n.hp < 30 && Math.random() < .5 && !n.recruited) {
      n.state = 'flee'; n.t = 10; n.angry = false; n.attitude = -40;
      G.ui.log(`${n.name} breaks and runs.`);
    }
  };
})();
