'use strict';
// The almanac: calendar, climate, plants, foods and things you can build.
const H = typeof window !== 'undefined' ? (window.H = window.H || {}) : (globalThis.H = globalThis.H || {});

H.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
H.DAYS_PER_MONTH = 8; // one played day stands for about four calendar days
// northern New England average high / low, °F
H.CLIMATE = [[28, 8], [32, 10], [41, 21], [54, 32], [67, 43], [75, 52], [80, 57], [78, 55], [70, 47], [57, 36], [45, 28], [33, 16]];
H.DAYLIGHT = [[7.3, 16.5], [6.8, 17.2], [6.1, 18], [6, 19.2], [5.3, 20], [5, 20.5], [5.3, 20.3], [5.8, 19.7], [6.4, 18.7], [7, 17.8], [6.6, 16.3], [7.2, 16.1]];

// wood: heat = warmth per armload, cure = seasoning days to become dry
H.TREES = {
  maple: { n: 'Sugar maple', heat: 1.15, cure: 30, leaf: '#4f8a3c', fall: '#d9512c' },
  oak: { n: 'Red oak', heat: 1.2, cure: 40, leaf: '#3f7a35', fall: '#9c4a22' },
  ash: { n: 'White ash', heat: 1.1, cure: 14, leaf: '#5d9444', fall: '#8d5f86' },
  birch: { n: 'Paper birch', heat: .9, cure: 22, leaf: '#6da347', fall: '#e2bd32' },
  beech: { n: 'American beech', heat: 1.15, cure: 30, leaf: '#558b3a', fall: '#c58b3b' },
  pine: { n: 'White pine', heat: .8, cure: 18, leaf: '#35603a', ever: true },
  hemlock: { n: 'Hemlock', heat: .75, cure: 20, leaf: '#2b5138', ever: true },
  apple: { n: 'Old apple tree', heat: 1.1, cure: 30, leaf: '#5c8a45', fall: '#a8953a' },
};

// kcal per unit, life = days before spoiling, c = vitamin C, cold = keeps in a root cellar
H.FOODS = {
  bar: { n: 'Energy bar', kcal: 350, life: 400 },
  greens: { n: 'Spring greens', kcal: 450, life: 3, c: 18 },
  fiddleheads: { n: 'Fiddleheads and ramps', kcal: 650, life: 4, c: 15 },
  berries: { n: 'Berries', kcal: 500, life: 3, c: 20 },
  dried_berries: { n: 'Dried berries', kcal: 500, life: 200, c: 4 },
  mushrooms: { n: 'Mushrooms', kcal: 400, life: 3 },
  dried_mushrooms: { n: 'Dried mushrooms', kcal: 400, life: 200 },
  apples: { n: 'Apples', kcal: 500, life: 12, c: 8, cold: true },
  rosehips: { n: 'Rose hips', kcal: 150, life: 60, c: 30, cold: true },
  cattail: { n: 'Cattail roots', kcal: 600, life: 6, c: 3, cold: true },
  acorns: { n: 'Raw acorns (leach before eating)', kcal: 0, life: 200 },
  acorn_meal: { n: 'Acorn meal', kcal: 900, life: 60 },
  nuts: { n: 'Hickory and beech nuts', kcal: 800, life: 120 },
  fish: { n: 'Fresh trout', kcal: 700, life: 2, raw: true },
  smoked_fish: { n: 'Smoked fish', kcal: 550, life: 60 },
  meat: { n: 'Fresh meat', kcal: 800, life: 3, raw: true },
  smoked_meat: { n: 'Smoked meat', kcal: 750, life: 80 },
  syrup: { n: 'Maple syrup', kcal: 1000, life: 400 },
  kale: { n: 'Kale', kcal: 300, life: 5, c: 30, cold: true },
  peas: { n: 'Peas', kcal: 500, life: 4, c: 14 },
  potatoes: { n: 'Potatoes', kcal: 900, life: 25, c: 6, cold: true },
  carrots: { n: 'Carrots', kcal: 450, life: 18, c: 8, cold: true },
  beans: { n: 'Dry beans', kcal: 900, life: 300 },
  corn: { n: 'Flint corn', kcal: 900, life: 300 },
  squash: { n: 'Winter squash', kcal: 800, life: 30, c: 8, cold: true },
};

// plant: months (0 = January) when sowing makes sense; grow = days to harvest
H.CROPS = {
  peas: { n: 'Peas', months: [3, 4], grow: 14, hardy: true, yield: [2, 3] },
  kale: { n: 'Kale', months: [3, 4, 6], grow: 12, hardy: true, very: true, yield: [3, 4] },
  potatoes: { n: 'Potatoes', months: [3, 4, 5], grow: 24, yield: [3, 5] },
  carrots: { n: 'Carrots', months: [3, 4, 5, 6], grow: 18, hardy: true, yield: [3, 4] },
  corn: { n: 'Flint corn', months: [4, 5], grow: 26, yield: [2, 3] },
  beans: { n: 'Beans', months: [4, 5], grow: 20, yield: [2, 3] },
  squash: { n: 'Winter squash', months: [4, 5], grow: 24, yield: [3, 4] },
};

H.ITEMS = {
  poles: 'Poles', boughs: 'Evergreen boughs', logs: 'Logs', stone: 'Stones', moss: 'Moss and clay', cord: 'Cordage', hide: 'Deer hides',
  hoe: 'Hoe', axe: 'Felling axe', saw: 'Bucksaw', pot: 'Iron pot', bow: 'Bow', arrows: 'Arrows', rifle: 'Old rifle', rounds: 'Rifle rounds',
  rod: 'Fishing line and rod', snare: 'Snares', taps: 'Sap taps', stove: 'Cast iron stove', blanket: 'Wool blanket', coat: 'Buckskin coat', mitts: 'Fur mittens', jars: 'Water jugs',
};

// Things built on the ground. shelter = fraction of cold kept out
H.BUILDS = {
  fire: { n: 'Campfire', hours: 1, need: { stone: 3 }, note: 'Cooking, boiling water, warmth.' },
  leanto: { n: 'Lean-to', hours: 4, need: { poles: 10, boughs: 8 }, note: 'Keeps off rain. Will not get you through January.' },
  cabin: { n: 'Log cabin', hours: 48, need: { logs: 36, stone: 20, moss: 12, poles: 12 }, tools: ['axe'], note: 'Real shelter. Needs a felling axe.' },
  woodshed: { n: 'Woodshed', hours: 6, need: { logs: 6, poles: 8 }, note: 'Firewood seasons twice as fast and stays dry.' },
  cellar: { n: 'Root cellar', hours: 14, need: { logs: 6, stone: 30 }, note: 'Roots, apples and squash keep all winter.' },
  smoker: { n: 'Smoke rack', hours: 3, need: { poles: 8, cord: 2 }, note: 'Preserves meat and fish.' },
  dryer: { n: 'Drying rack', hours: 2, need: { poles: 6, cord: 2 }, note: 'Dries berries and mushrooms.' },
  fence: { n: 'Garden fence', hours: 8, need: { poles: 30, cord: 4 }, note: 'Keeps deer and rabbits out of the garden.' },
};

// Crafted in your hands
H.CRAFTS = {
  cord: { n: 'Twist cordage from bark', hours: 1.5, give: { cord: 2 } },
  hoe: { n: 'Carve a digging hoe', hours: 2, need: { poles: 1, cord: 1 }, give: { hoe: 1 }, once: true },
  rod: { n: 'Rig a fishing rod', hours: 1, need: { poles: 1, cord: 1 }, give: { rod: 1 }, once: true },
  snare: { n: 'Make two snares', hours: 1.5, need: { cord: 2 }, give: { snare: 2 } },
  taps: { n: 'Whittle sap taps and buckets', hours: 3, need: { poles: 4 }, give: { taps: 4 } },
  bow: { n: 'Shape an ash bow', hours: 8, need: { poles: 2, cord: 3 }, give: { bow: 1, arrows: 8 }, once: true },
  arrows: { n: 'Make arrows', hours: 2, need: { poles: 2, cord: 1 }, give: { arrows: 6 } },
  jars: { n: 'Make bark water containers', hours: 3, need: { cord: 2 }, give: { jars: 1 }, once: true },
  coat: { n: 'Tan hides into a coat', hours: 12, need: { hide: 3, cord: 3 }, give: { coat: 1 }, once: true },
  mitts: { n: 'Sew fur mittens', hours: 4, need: { hide: 1, cord: 1 }, give: { mitts: 1 }, once: true },
};

H.ALMANAC = [
  'Deep cold. Stay fed, keep the stove going, check snares, ice-fish. Brew pine needle tea against scurvy.',
  'Still winter. Hold on to your stores. Plan the garden.',
  'Sap runs: tap sugar maples on warm days after freezing nights. Cut next winter’s wood while it is cool.',
  'Fiddleheads, ramps and dandelions. Sow peas, kale, carrots and potatoes. Fell trees for the cabin.',
  'Last frosts. Sow corn, beans and squash late in the month. Get firewood cut so it can season.',
  'Garden needs water and weeding. Wild strawberries. Build the cabin while the days are long.',
  'Blueberries and raspberries: eat some, dry the rest. Sow more kale for fall.',
  'Berries and mushrooms. First harvests. Build a root cellar.',
  'Harvest before frost. Apples, acorns, nuts. Deer are moving.',
  'Last harvest and last dry wood. Hunt, smoke meat, gather rose hips and cattails.',
  'Ground is freezing. Meat keeps outdoors once it stays cold. Chink the cabin, sleep warm.',
  'Winter has arrived. Live on what you put by.',
];
