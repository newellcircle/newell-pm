'use strict';
// Items, loot tables and recipes.
const G = window.G || (window.G = {});

// w = weight (kg), v = barter value, c = category
const I = {};
function item(id, n, c, w, v, extra) { I[id] = Object.assign({ n, c, w, v }, extra); }

// food: h = hunger removed, t = thirst removed, per = days until it spoils, sick = illness risk
item('can_beans', 'Canned beans', 'food', .5, 6, { h: 25 });
item('can_soup', 'Canned soup', 'food', .5, 6, { h: 20, t: 8 });
item('can_fruit', 'Canned peaches', 'food', .5, 6, { h: 15, t: 12 });
item('can_tuna', 'Canned tuna', 'food', .2, 5, { h: 18 });
item('cereal', 'Box of cereal', 'food', .4, 4, { h: 20, t: -4 });
item('crackers', 'Crackers', 'food', .2, 3, { h: 12, t: -5 });
item('pasta', 'Dry pasta', 'food', .5, 3, { h: 6, raw: true });
item('rice', 'Bag of rice', 'food', 1, 6, { h: 8, raw: true });
item('peanut_butter', 'Peanut butter', 'food', .5, 8, { h: 35, t: -6 });
item('granola', 'Granola bar', 'food', .1, 2, { h: 10 });
item('chips', 'Potato chips', 'food', .2, 2, { h: 10, t: -6 });
item('chocolate', 'Chocolate bar', 'food', .1, 3, { h: 9 });
item('bread', 'Loaf of bread', 'food', .5, 4, { h: 28, per: 5 });
item('milk', 'Milk', 'food', 1, 3, { h: 8, t: 25, per: 2 });
item('cheese', 'Cheese', 'food', .3, 4, { h: 18, per: 6 });
item('leftovers', 'Leftovers', 'food', .4, 2, { h: 28, per: 2 });
item('cold_cuts', 'Cold cuts', 'food', .3, 3, { h: 20, per: 3 });
item('eggs', 'Eggs', 'food', .6, 4, { h: 14, per: 8, raw: true });
item('meat', 'Raw meat', 'food', .7, 6, { h: 12, per: 3, raw: true, sick: .5 });
item('frozen_meal', 'Frozen dinner', 'food', .4, 3, { h: 26, per: 2 });
item('apple', 'Apple', 'food', .2, 2, { h: 10, t: 8, per: 25 });
item('vegetables', 'Vegetables', 'food', .4, 3, { h: 12, t: 6, per: 12 });
item('berries', 'Wild berries', 'food', .1, 1, { h: 6, t: 4, per: 4 });
item('mushrooms', 'Wild mushrooms', 'food', .1, 1, { h: 7, per: 4, wild: true });
item('pet_food', 'Can of pet food', 'food', .4, 1, { h: 18, sick: .25 });
item('fish', 'Raw fish', 'food', .5, 5, { h: 12, per: 2, raw: true, sick: .4 });
item('stew', 'Hot stew', 'food', .6, 10, { h: 55, t: 20, per: 2 });
item('cooked_meat', 'Cooked meat', 'food', .5, 9, { h: 38, per: 4 });
item('cooked_fish', 'Cooked fish', 'food', .4, 8, { h: 32, per: 3 });
item('hot_meal', 'Hot pasta or rice', 'food', .6, 6, { h: 42, per: 2 });

// drinks
item('soda', 'Soda', 'drink', .4, 3, { t: 20, h: 4 });
item('juice', 'Juice box', 'drink', .3, 3, { t: 22, h: 4 });
item('beer', 'Beer', 'drink', .4, 5, { t: 10, tired: 8 });
item('wine', 'Wine', 'drink', 1.2, 9, { t: 8, tired: 15 });
item('whiskey', 'Whiskey', 'drink', .9, 12, { tired: 18, pain: 25, antiseptic: true });
item('coffee', 'Cold brew coffee', 'drink', .4, 4, { t: 12, tired: -25 });

// water containers: cap = litres
item('bottle', 'Water bottle', 'water', .1, 3, { cap: 1 });
item('jug', 'Water jug', 'water', .3, 6, { cap: 4 });
item('pot', 'Cooking pot', 'water', 1, 8, { cap: 3, dmg: 9, spd: 1.1, reach: 1.3 });
item('bucket', 'Bucket', 'water', .8, 6, { cap: 10 });

// medicine
item('bandage', 'Bandage', 'med', .1, 6);
item('disinfectant', 'Disinfectant', 'med', .3, 8, { antiseptic: true });
item('antibiotics', 'Antibiotics', 'med', .1, 25);
item('painkillers', 'Painkillers', 'med', .1, 9);
item('first_aid', 'First aid kit', 'med', .8, 22);
item('splint', 'Splint', 'med', .4, 5);
item('antacid', 'Stomach medicine', 'med', .1, 9);
item('water_tabs', 'Purification tablets', 'med', .1, 14, { uses: 10 });
item('water_filter', 'Camping water filter', 'tool', .4, 30, { uses: 40 });
item('bleach', 'Bleach', 'mat', 1, 8, { uses: 20 });

// tools
item('flashlight', 'Flashlight', 'tool', .4, 10);
item('batteries', 'Batteries', 'tool', .2, 8, { uses: 8 });
item('matches', 'Matches', 'tool', .05, 5, { uses: 20 });
item('lighter', 'Lighter', 'tool', .05, 7, { uses: 40 });
item('can_opener', 'Can opener', 'tool', .1, 5);
item('saw', 'Hand saw', 'tool', .8, 10);
item('hammer', 'Hammer', 'tool', 1, 12, { dmg: 16, spd: .9, reach: 1.3, dur: 80 });
item('screwdriver', 'Screwdriver', 'tool', .2, 5, { dmg: 10, spd: .6, reach: 1.1, dur: 30 });
item('camp_stove', 'Camp stove', 'tool', 1.5, 25);
item('propane', 'Propane canister', 'tool', .5, 10, { uses: 12 });
item('gas_can', 'Gas can', 'tool', 1.5, 12, { cap: 10 });
item('hose', 'Siphon hose', 'tool', .3, 6);
item('generator', 'Portable generator', 'tool', 18, 80);
item('radio', 'Hand-crank radio', 'tool', .5, 18);
item('fishing_rod', 'Fishing rod', 'tool', .8, 12);
item('tarp', 'Tarp', 'mat', 1, 9);
item('sleeping_bag', 'Sleeping bag', 'tool', 1.8, 20);

// weapons (dmg, seconds per swing, reach in tiles, durability)
item('kitchen_knife', 'Kitchen knife', 'weapon', .2, 8, { dmg: 18, spd: .65, reach: 1.2, dur: 35, blade: true });
item('hunting_knife', 'Hunting knife', 'weapon', .3, 18, { dmg: 24, spd: .65, reach: 1.2, dur: 90, blade: true });
item('bat', 'Baseball bat', 'weapon', 1, 14, { dmg: 22, spd: 1, reach: 1.7, dur: 70 });
item('crowbar', 'Crowbar', 'weapon', 2, 20, { dmg: 23, spd: 1.1, reach: 1.6, dur: 200 });
item('axe', 'Axe', 'weapon', 2.5, 30, { dmg: 36, spd: 1.4, reach: 1.7, dur: 100, blade: true });
item('shovel', 'Shovel', 'weapon', 2, 10, { dmg: 19, spd: 1.3, reach: 1.9, dur: 70 });
item('golf_club', 'Golf club', 'weapon', .5, 6, { dmg: 15, spd: .9, reach: 1.8, dur: 25 });
item('hockey_stick', 'Hockey stick', 'weapon', .6, 7, { dmg: 14, spd: .9, reach: 1.9, dur: 25 });
item('pitchfork', 'Pitchfork', 'weapon', 2, 12, { dmg: 25, spd: 1.3, reach: 2.1, dur: 60 });
item('spear', 'Wooden spear', 'weapon', 1.2, 6, { dmg: 22, spd: 1.1, reach: 2.1, dur: 18 });
item('shotgun', 'Shotgun', 'weapon', 3.2, 70, { gun: true, dmg: 80, spd: 1.5, reach: 12, ammo: 'shells', dur: 300 });
item('rifle', 'Hunting rifle', 'weapon', 3.5, 70, { gun: true, dmg: 70, spd: 1.6, reach: 26, ammo: 'rifle_ammo', dur: 300 });
item('pistol', 'Pistol', 'weapon', 1, 60, { gun: true, dmg: 45, spd: .7, reach: 14, ammo: 'pistol_ammo', dur: 300 });
item('shells', 'Shotgun shells', 'ammo', .05, 3);
item('rifle_ammo', 'Rifle rounds', 'ammo', .02, 3);
item('pistol_ammo', 'Pistol rounds', 'ammo', .02, 2);

// materials
item('plank', 'Plank', 'mat', 1.2, 3);
item('nails', 'Nails', 'mat', .01, .3);
item('firewood', 'Firewood', 'mat', 1, 2);
item('cloth', 'Cloth', 'mat', .1, 1);
item('wire', 'Wire', 'mat', .2, 3);
item('duct_tape', 'Duct tape', 'mat', .2, 6, { uses: 4 });
item('seeds', 'Seed packet', 'mat', .05, 4);

// clothing and bags: warm = insulation, cap = extra carry weight
item('sweater', 'Wool sweater', 'wear', .6, 8, { slot: 'torso', warm: 10 });
item('coat', 'Winter coat', 'wear', 1.6, 20, { slot: 'coat', warm: 22 });
item('turnout', 'Firefighter turnout coat', 'wear', 4, 30, { slot: 'coat', warm: 18, armor: .35 });
item('leather_jacket', 'Leather jacket', 'wear', 1.5, 18, { slot: 'coat', warm: 12, armor: .2 });
item('hat', 'Knit hat', 'wear', .1, 4, { slot: 'head', warm: 6 });
item('helmet', 'Bike helmet', 'wear', .4, 8, { slot: 'head', armor: .1 });
item('gloves', 'Gloves', 'wear', .2, 5, { slot: 'hands', warm: 5, armor: .05 });
item('boots', 'Boots', 'wear', 1.2, 14, { slot: 'feet', warm: 8 });
item('school_bag', 'Backpack', 'bag', .6, 12, { cap: 10 });
item('hiking_pack', 'Hiking pack', 'bag', 1.4, 35, { cap: 22 });
item('duffel', 'Duffel bag', 'bag', .9, 18, { cap: 15 });

// books double the experience you earn in one skill
for (const [id, n, sk] of [['book_carp', 'Carpentry manual', 'carpentry'], ['book_cook', 'Cookbook', 'cooking'],
  ['book_aid', 'First aid handbook', 'firstaid'], ['book_forage', 'New England field guide', 'foraging'],
  ['book_fish', "Angler's guide", 'fishing'], ['book_mech', 'Repair manual', 'mechanics']]) {
  item(id, n, 'book', .5, 10, { skill: sk });
}
item('novel', 'Paperback novel', 'book', .3, 2, {});
item('cash', 'Cash', 'junk', 0, 0);
item('phone', 'Dead phone', 'junk', .2, 0);

// ---------------------------------------------------------------- loot
// Each table: [chance of being empty, [min rolls, max rolls], "id:weight[:qty] ..."]
const L = {};
function table(key, empty, rolls, spec) {
  L[key] = { empty, rolls, list: spec.trim().split(/\s+/).map(s => { const [id, w, q] = s.split(':'); return { id, w: +w, q: q ? +q : 1 }; }) };
}
// homes
table('fridge', .15, [1, 4], 'milk:4 cheese:3 leftovers:4 cold_cuts:3 eggs:3 vegetables:3 apple:3:3 soda:3:2 juice:2 beer:2:3 meat:2');
table('freezer', .3, [1, 3], 'meat:5:2 frozen_meal:6:2');
table('cupboard', .2, [1, 4], 'can_beans:4 can_soup:4 can_fruit:2 can_tuna:3 cereal:4 crackers:3 pasta:4 rice:2 peanut_butter:3 granola:3:3 bread:2 pet_food:1 bottle:2 matches:1 can_opener:1');
table('pantry', .15, [2, 5], 'can_beans:4:2 can_soup:4:2 can_fruit:3 pasta:3 rice:2 cereal:2 jug:2 soda:2:4 chips:2 granola:2:4 pet_food:1');
table('stove', .3, [1, 2], 'pot:5 matches:3 lighter:1 kitchen_knife:2 can_opener:2');
table('sink', .4, [1, 2], 'bleach:3 cloth:3:3 bottle:3 bucket:1 disinfectant:1 jug:1');
table('medcab', .2, [1, 3], 'bandage:5:2 painkillers:5 disinfectant:3 antacid:3 antibiotics:1 first_aid:1');
table('dresser', .25, [1, 3], 'cloth:6:2 sweater:4 hat:3 gloves:3 cash:2 flashlight:1 batteries:1');
table('wardrobe', .2, [1, 3], 'coat:4 sweater:4 boots:3 leather_jacket:1 school_bag:2 duffel:1 cloth:3:3 hiking_pack:.6 sleeping_bag:1 shotgun:.15 rifle:.1');
table('nightstand', .4, [1, 2], 'novel:4 flashlight:3 batteries:2 painkillers:2 phone:3 cash:2 lighter:1 pistol:.12 pistol_ammo:.3:8');
table('sofa', .75, [1, 1], 'phone:2 cash:2 lighter:1 chips:1 cloth:1');
table('tv', .6, [1, 2], 'batteries:3 radio:1 phone:2 lighter:1');
table('bookshelf', .2, [1, 3], 'novel:6 book_cook:1 book_carp:1 book_aid:1 book_forage:1 book_fish:.7 book_mech:.7 matches:1');
table('table', .6, [1, 2], 'apple:2 bread:1 bottle:2 matches:1 phone:1 novel:1');
table('desk', .4, [1, 3], 'batteries:2 cash:2 phone:2 granola:2 duct_tape:1 lighter:1 screwdriver:1 bottle:1');
table('fireplace', .3, [1, 2], 'firewood:6:3 matches:2');
table('washer', .5, [1, 2], 'cloth:5:3 bleach:3 sweater:1');
table('waterheater', 1, [0, 0], 'cloth:1');
table('toilet', 1, [0, 0], 'cloth:1');
table('toolbench', .15, [2, 4], 'hammer:4 saw:3 screwdriver:4 nails:6:15 duct_tape:3 wire:3 batteries:2 flashlight:2 crowbar:1 hose:1');
table('shelf', .3, [1, 3], 'gas_can:2 hose:2 tarp:3 bucket:3 nails:2:10 plank:4:2 bat:1 golf_club:1 hockey_stick:1 camp_stove:1 propane:2 fishing_rod:1 shovel:2 axe:1 helmet:1 sleeping_bag:1 generator:.2 can_beans:.5');
table('crate', .35, [1, 3], 'plank:5:3 cloth:3:2 tarp:2 wire:2 firewood:4:3 nails:2:8 novel:1');
table('trunk', .55, [1, 2], 'bottle:3 crowbar:2 flashlight:2 first_aid:1 tarp:2 duct_tape:2 granola:2:2 bat:1 golf_club:2 duffel:1 cloth:2');
table('shed:shelf', .2, [1, 3], 'shovel:4 axe:2 pitchfork:1 hose:3 gas_can:3 tarp:3 bucket:4 seeds:4:2 plank:4:3 nails:3:12 wire:2 generator:.15');
table('barn:haybale', .7, [1, 1], 'eggs:2 cloth:1 wire:1 pitchfork:1');
table('barn:shelf', .2, [1, 3], 'pitchfork:3 shovel:3 axe:2 bucket:4 wire:4 tarp:3 seeds:4:3 plank:4:4 firewood:3:4 gas_can:2 generator:.5 rifle_ammo:.4:6 shells:.4:4');
table('farm:haybale', .6, [1, 1], 'eggs:3 apple:2:4 vegetables:2:3');
table('farm:shelf', .15, [2, 4], 'vegetables:5:4 apple:4:5 eggs:3 seeds:4:3 pitchfork:2 axe:2 shovel:2 wire:2 bucket:3 generator:.6 shells:1:6 shotgun:.3');
table('wealthy', .5, [1, 2], 'whiskey:3 wine:4 hunting_knife:1 golf_club:3 cash:4 first_aid:1 generator:.3 shotgun:.3 shells:.5:6');
// businesses
table('grocery:shelf', .12, [2, 5], 'can_beans:4:3 can_soup:4:3 can_fruit:3:2 can_tuna:3:3 cereal:3:2 crackers:2 pasta:3:2 rice:2 peanut_butter:2 granola:3:5 chips:2:2 pet_food:2:2 bleach:1 matches:1:2 batteries:1 can_opener:.5 chocolate:2:3');
table('grocery:cooler', .2, [2, 4], 'milk:3:2 cheese:3:2 cold_cuts:3:2 meat:3:2 eggs:2 juice:3:3 frozen_meal:3:2 vegetables:3:3 apple:3:4');
table('grocery:crate', .2, [2, 4], 'jug:4:2 soda:3:6 can_beans:2:4 bread:2:2 rice:2:2');
table('convenience:shelf', .25, [1, 3], 'chips:4:3 chocolate:4:3 granola:3:4 crackers:2 lighter:2 batteries:2 bottle:2 duct_tape:1 matches:2 painkillers:1');
table('convenience:cooler', .25, [1, 3], 'soda:5:3 juice:3:2 coffee:3:2 beer:2:4 milk:1 cold_cuts:1 jug:1');
table('convenience:crate', .3, [1, 3], 'propane:3 jug:3 firewood:3:4 gas_can:1');
table('liquor:shelf', .2, [1, 3], 'wine:5:2 whiskey:3 beer:4:6 chips:2:2 lighter:1');
table('pharmacy:shelf', .2, [1, 4], 'bandage:4:3 disinfectant:3 painkillers:4 antacid:3 water_tabs:1 chocolate:1:2 granola:1:3 flashlight:1 batteries:2 jug:1');
table('pharmacy:medcab', .25, [1, 3], 'antibiotics:5 painkillers:4:2 first_aid:2 bandage:3:4 antacid:2');
table('medical:medcab', .2, [1, 3], 'bandage:5:3 disinfectant:4 painkillers:3 antibiotics:2 first_aid:2 splint:2');
table('vet:medcab', .2, [1, 3], 'antibiotics:3 bandage:4:3 disinfectant:3 painkillers:1');
table('vet:shelf', .2, [1, 3], 'pet_food:8:4 cloth:2:3 bucket:1 bandage:1');
table('police:locker', .3, [1, 3], 'pistol_ammo:3:12 flashlight:4 batteries:3 first_aid:2 boots:2 duffel:1 granola:1:3 radio:2');
table('police:gunlocker', .05, [2, 4], 'pistol:4 pistol_ammo:5:18 shotgun:3 shells:4:12 rifle:1 rifle_ammo:1:10');
table('fire:locker', .15, [1, 3], 'turnout:3 boots:3 gloves:3 axe:2 crowbar:2 flashlight:3 first_aid:2 helmet:1');
table('fire:shelf', .15, [1, 3], 'axe:3 crowbar:3 hose:2 gas_can:2 tarp:2 bandage:2:4 first_aid:2 jug:2 generator:.7 radio:1');
table('school:locker', .4, [1, 2], 'school_bag:3 novel:3 granola:2 juice:1 sweater:1 hat:1 gloves:1 hockey_stick:1 bat:.6 phone:2');
table('school:desk', .6, [1, 2], 'novel:2 granola:2 batteries:1 duct_tape:1 cash:1');
table('school:medcab', .1, [2, 3], 'bandage:5:4 disinfectant:3 first_aid:3 painkillers:2');
table('school:pantry', .1, [2, 5], 'can_beans:4:3 can_fruit:4:3 pasta:3:3 rice:2:2 juice:3:6 peanut_butter:2 crackers:3:2');
table('library:bookshelf', .25, [1, 3], 'novel:8 book_cook:1 book_carp:1.2 book_aid:1.2 book_forage:1.2 book_fish:1 book_mech:1');
table('church:pew', .9, [1, 1], 'novel:1 cash:1');
table('church:pantry', .1, [2, 5], 'can_beans:4:3 can_soup:4:3 pasta:3:2 rice:2 peanut_butter:2 cereal:2 jug:1 matches:2 sweater:1 coat:1');
table('community:pantry', .1, [2, 5], 'can_beans:4:3 can_soup:4:3 can_fruit:3:2 pasta:3:2 cereal:2 peanut_butter:2 jug:2 bandage:1 coat:1 sleeping_bag:.5');
table('pizza:cooler', .2, [1, 4], 'cheese:5:3 vegetables:4:3 cold_cuts:3:2 meat:2 soda:4:4 juice:1');
table('pizza:pantry', .15, [2, 4], 'pasta:4:3 can_beans:2:3 bread:3:2 vegetables:2 jug:1 propane:1');
table('hardware:shelf', .15, [2, 4], 'nails:5:40 hammer:2 saw:2 crowbar:2 axe:2 duct_tape:3 wire:3 tarp:3 bucket:2 batteries:3 flashlight:2 propane:2 camp_stove:1 generator:.6 gas_can:2 water_filter:.5 seeds:2:4');
table('hardware:crate', .15, [2, 4], 'plank:8:6 nails:3:30 firewood:3:5 tarp:2');
table('auto:toolchest', .15, [2, 4], 'screwdriver:4 hammer:3 crowbar:3 duct_tape:3 wire:2 hose:3 flashlight:2 batteries:2');
table('auto:shelf', .2, [1, 3], 'gas_can:4 hose:3 bucket:2 tarp:2 cloth:3:4 generator:.3');
table('post:crate', .15, [1, 2], 'novel:2 batteries:1 sweater:1 boots:1 hat:1 granola:1:4 chocolate:1:2 water_filter:.3 antacid:.5 flashlight:1 camp_stove:.3 seeds:1:2 cloth:2:3 hunting_knife:.2 sleeping_bag:.4');
table('retail:rack', .15, [1, 3], 'sweater:5 coat:3 hat:3 gloves:3 boots:2 leather_jacket:1 cloth:4:3 school_bag:2 duffel:1');
table('retail:shelf', .4, [1, 2], 'cloth:3:2 matches:2 lighter:1 chocolate:2 bleach:1 bottle:1 seeds:1');
table('bank:desk', .5, [1, 2], 'cash:6 chocolate:1 batteries:1 coffee:1');
table('office:desk', .4, [1, 3], 'coffee:2 granola:3:2 batteries:2 cash:2 painkillers:2 duct_tape:1 phone:2 bottle:2');
table('office:filecab', .8, [1, 1], 'cash:1 lighter:1 whiskey:.3 first_aid:.3');
table('office:fridge', .3, [1, 3], 'soda:3:2 leftovers:2 juice:2 apple:2 cheese:1');

G.ITEMS = I;

G.makeStack = function (id, q, day, container) {
  const d = I[id], s = { id, q: q || 1 };
  if (d.per) s.s = day + d.per + (container === 'freezer' ? 3 : container === 'fridge' || container === 'cooler' ? 1 : 0);
  if (d.uses) s.u = d.uses;
  if (d.dur) s.u = d.dur;
  if (d.cap && d.c !== 'bag') s.u = 0;
  return s;
};

G.rollLoot = function (theme, furn, rng, wealth, day) {
  const t = L[theme + ':' + furn] || L[furn];
  if (!t) return [];
  const out = [];
  // the longer the collapse lasts, the more places have already been picked over
  const picked = Math.min(.45, Math.max(0, day - 3) * .015);
  const roll = tab => {
    const total = tab.list.reduce((a, e) => a + e.w, 0);
    const n = tab.rolls[0] + Math.floor(rng() * (tab.rolls[1] - tab.rolls[0] + 1));
    for (let k = 0; k < n; k++) {
      let r = rng() * total, e = tab.list[0];
      for (e of tab.list) { r -= e.w; if (r <= 0) break; }
      const d = I[e.id];
      const q = e.q > 1 ? 1 + Math.floor(rng() * e.q) : 1;
      const s = G.makeStack(e.id, q, 1, furn);
      if (d.dur) s.u = Math.ceil(d.dur * (.4 + rng() * .6));
      if (d.cap && d.c !== 'bag') { // some containers are found already filled
        const full = d.c === 'water' && e.id !== 'pot' && e.id !== 'bucket' && rng() < .4;
        s.u = full ? d.cap : e.id === 'gas_can' && rng() < .4 ? Math.ceil(rng() * 8) : 0;
      }
      const same = !d.dur && !d.uses && !d.cap && out.find(o => o.id === e.id);
      if (same) same.q += q; else out.push(s);
    }
  };
  if (rng() >= t.empty + picked) roll(t);
  if (wealth === 2 && /wardrobe|nightstand|cupboard|shelf|desk/.test(furn) && rng() < .12) roll(L.wealthy);
  if (wealth === 0 && out.length > 1 && rng() < .4) out.pop();
  return out;
};

// ---------------------------------------------------------------- recipes
// need: consumed; tools: kept; heat: needs a lit fire, fireplace or camp stove
G.RECIPES = [
  { n: 'Rip cloth into a bandage', need: { cloth: 1 }, give: 'bandage', skill: 'firstaid', xp: 3, t: 2 },
  { n: 'Splint', need: { plank: 1, cloth: 2 }, give: 'splint', skill: 'firstaid', xp: 6, t: 4 },
  { n: 'Split a plank into firewood', need: { plank: 1 }, tools: ['saw|axe'], give: 'firewood', q: 2, skill: 'carpentry', xp: 2, t: 3 },
  { n: 'Saw firewood into a plank', need: { firewood: 2 }, tools: ['saw'], give: 'plank', skill: 'carpentry', xp: 6, t: 5 },
  { n: 'Pull nails from planks', need: { plank: 1 }, tools: ['hammer|crowbar'], give: 'nails', q: 4, skill: 'carpentry', xp: 3, t: 4 },
  { n: 'Wooden spear', need: { plank: 1 }, tools: ['kitchen_knife|hunting_knife|axe'], give: 'spear', skill: 'carpentry', xp: 8, t: 6 },
  { n: 'Improvised fishing rod', need: { plank: 1, wire: 1 }, give: 'fishing_rod', skill: 'fishing', xp: 8, t: 6 },
  { n: 'Build a campfire', need: { firewood: 3 }, tools: ['matches|lighter'], place: 'campfire', skill: 'cooking', xp: 4, t: 5 },
  { n: 'Build a rain collector', need: { plank: 4, nails: 8, tarp: 1 }, tools: ['hammer'], place: 'collector', skill: 'carpentry', xp: 25, t: 10, level: 1 },
  { n: 'Build a storage crate', need: { plank: 3, nails: 6 }, tools: ['hammer'], place: 'storage', skill: 'carpentry', xp: 15, t: 8 },
  { n: 'Cook meat', need: { meat: 1 }, heat: true, give: 'cooked_meat', skill: 'cooking', xp: 10, t: 6 },
  { n: 'Cook fish', need: { fish: 1 }, heat: true, give: 'cooked_fish', skill: 'cooking', xp: 10, t: 6 },
  { n: 'Boil pasta', need: { pasta: 1 }, heat: true, water: 1, tools: ['pot'], give: 'hot_meal', skill: 'cooking', xp: 8, t: 6 },
  { n: 'Boil rice', need: { rice: 1 }, heat: true, water: 1, tools: ['pot'], give: 'hot_meal', q: 2, skill: 'cooking', xp: 10, t: 7 },
  { n: 'Stew (beans and vegetables)', need: { can_beans: 1, vegetables: 1 }, heat: true, water: 1, tools: ['pot'], give: 'stew', q: 2, skill: 'cooking', xp: 18, t: 9, level: 1 },
  { n: 'Stew (meat and vegetables)', need: { meat: 1, vegetables: 1 }, heat: true, water: 1, tools: ['pot'], give: 'stew', q: 2, skill: 'cooking', xp: 20, t: 9, level: 1 },
];
