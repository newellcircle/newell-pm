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
  canned: { n: 'Store cans', kcal: 700, life: 500, c: 2 },
  dried: { n: 'Rice, oats and pasta', kcal: 900, life: 500 },
  jarred: { n: 'Home canned food', kcal: 700, life: 400, c: 10 },
  salted_meat: { n: 'Salted meat', kcal: 750, life: 150 },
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
  poles: 'Poles', boughs: 'Evergreen boughs', logs: 'Logs', planks: 'Planks', stone: 'Stones', moss: 'Moss and clay', cord: 'Cordage', hide: 'Deer hides',
  nails: 'Nails', glass: 'Window glass', wire: 'Electrical wire', pipe: 'Pipe', salt: 'Salt', canjars: 'Canning jars',
  hoe: 'Hoe', axe: 'Felling axe', saw: 'Bucksaw', hammer: 'Framing hammer', crowbar: 'Crowbar', screwdriver: 'Screwdriver', hose: 'Siphon hose',
  pot: 'Iron pot', bow: 'Bow', arrows: 'Arrows', rifle: 'Old rifle', rounds: 'Rifle rounds', rod: 'Fishing rod', snare: 'Snares', taps: 'Sap taps',
  blanket: 'Wool blanket', coat: 'Winter coat', mitts: 'Mittens', jars: 'Water jugs', meds: 'Medicine', vitamins: 'Vitamins',
  lantern: 'Oil lantern', oil: 'Lamp oil (hours)', flashlight: 'Flashlight', batteries: 'Flashlight batteries', fuel: 'Gasoline (L)',
  stove: 'Cast iron stove', stovepipe: 'Stovepipe', panel: 'Solar panel', battery: 'Deep-cycle battery', controller: 'Charge controller', bulb: 'LED lamp', pump: 'Hand pump', sink: 'Sink',
};
// too heavy to carry: a running car has to be close by
H.HEAVY = { stove: 1, panel: 1, battery: 1, pump: 1, sink: 1, glass: 1 };

// library books. hours = reading time
H.BOOKS = {
  firewood: { n: 'The Woodlot and the Woodpile', hours: 4, teach: 'Fell and split a third faster. Build a woodshed that seasons wood twice as fast.' },
  carpentry: { n: 'Timber Framing for One', hours: 6, teach: 'Saw logs into planks. Framed walls. All building goes a third faster.' },
  solar: { n: 'Living on Sunlight', hours: 6, teach: 'Wire solar panels, batteries and lamps.' },
  plumbing: { n: 'Gravity and Hand Pumps', hours: 5, teach: 'Drive a well with a hand pump and plumb a sink indoors.' },
  venting: { n: 'Chimneys, Draft and Poison Air', hours: 3, teach: 'Vent a stove safely. It gives more heat from less wood.' },
  farming: { n: 'The Northern Kitchen Garden', hours: 5, teach: 'Bigger harvests, saved seed, work beds a third faster.' },
  preserving: { n: 'Putting Food By', hours: 4, teach: 'Can food in jars and salt meat so it lasts for seasons.' },
  trapping: { n: 'Lines, Snares and Deadfalls', hours: 4, teach: 'Build deadfall traps from stone and poles. Catch more fish and game.' },
  foraging: { n: 'Wild Plants and Fungi', hours: 4, teach: 'Tell safe mushrooms from deadly ones. Leach acorns. Gather more.' },
  firstaid: { n: 'Where There Is No Doctor', hours: 4, teach: 'Treat sickness and wounds with what you have.' },
  auto: { n: 'Shade Tree Mechanic', hours: 3, teach: 'Hot-wire a car cleanly and fast. Drive on less fuel.' },
};

// pieces you place one tile at a time. kind: floor, wall (blocks), obj (furniture or yard)
H.PIECES = {
  floor: { n: 'Floor', kind: 'floor', hours: .25, need: { poles: 2 } },
  plankfloor: { n: 'Plank floor', kind: 'floor', hours: .2, need: { planks: 1, nails: 2 }, book: 'carpentry' },
  logwall: { n: 'Log wall', kind: 'wall', w: 'wall', mat: 'log', hours: .7, need: { logs: 1, moss: 1 } },
  framewall: { n: 'Framed wall', kind: 'wall', w: 'wall', mat: 'frame', hours: .5, need: { planks: 2, nails: 4 }, book: 'carpentry', tools: ['hammer'] },
  door: { n: 'Door', kind: 'wall', w: 'door', hours: .8, need: { poles: 4, cord: 1 } },
  window: { n: 'Window', kind: 'wall', w: 'window', mat: 'log', hours: .8, need: { logs: 1, glass: 1 } },
  bed: { n: 'Bough bed', kind: 'obj', hours: 1, need: { poles: 4, boughs: 8 }, note: 'Sleep better.' },
  hearth: { n: 'Stone fireplace', kind: 'obj', hours: 3, need: { stone: 20, moss: 6 }, note: 'Heats a room. Wood-hungry but safe.' },
  stove: { n: 'Woodstove', kind: 'obj', hours: 1.5, need: { stove: 1, stovepipe: 1 }, note: 'Far better heat. Vent it properly.' },
  sink: { n: 'Sink', kind: 'obj', hours: 2, need: { sink: 1, pipe: 2 }, book: 'plumbing', note: 'Water indoors. Needs a pump.' },
  pump: { n: 'Well and hand pump', kind: 'obj', hours: 8, need: { pump: 1, pipe: 4, stone: 6 }, book: 'plumbing', note: 'Clean water at your door.' },
  barrel: { n: 'Rain barrel', kind: 'obj', hours: 1, need: { poles: 4, cord: 2 }, note: 'Catches rain to drink.' },
  panel: { n: 'Solar panel', kind: 'obj', hours: 2, need: { panel: 1, wire: 1, controller: 1 }, book: 'solar' },
  battery: { n: 'Battery bank', kind: 'obj', hours: 1, need: { battery: 1, wire: 1 }, book: 'solar' },
  lamp: { n: 'Electric lamp', kind: 'obj', hours: .5, need: { bulb: 1, wire: 1 }, book: 'solar' },
  fire: { n: 'Campfire', kind: 'obj', hours: .5, need: { stone: 3 }, note: 'Outdoors. Cooking and light.' },
  woodshed: { n: 'Woodshed', kind: 'obj', hours: 4, need: { logs: 4, poles: 8 }, book: 'firewood' },
  cellar: { n: 'Root cellar', kind: 'obj', hours: 9, need: { logs: 4, stone: 20 }, note: 'Keeps roots all winter.' },
  smoker: { n: 'Smoke rack', kind: 'obj', hours: 2, need: { poles: 8, cord: 2 } },
  dryer: { n: 'Drying rack', kind: 'obj', hours: 1.5, need: { poles: 6, cord: 2 } },
  fence: { n: 'Fence post', kind: 'obj', hours: .3, need: { poles: 3 }, note: 'Eight or more keep deer out of the garden.' },
  deadfall: { n: 'Deadfall trap', kind: 'obj', hours: .8, need: { stone: 2, poles: 2 }, book: 'trapping' },
};

H.CRAFTS = {
  cord: { n: 'Twist cordage from bark', hours: 1, give: { cord: 2 } },
  planks: { n: 'Saw a log into planks', hours: .8, need: { logs: 1 }, give: { planks: 4 }, book: 'carpentry', tools: ['saw'] },
  hoe: { n: 'Carve a digging hoe', hours: 1.5, need: { poles: 1, cord: 1 }, give: { hoe: 1 }, once: true },
  rod: { n: 'Rig a fishing rod', hours: 1, need: { poles: 1, cord: 1 }, give: { rod: 1 }, once: true },
  snare: { n: 'Make two snares', hours: 1, need: { cord: 2 }, give: { snare: 2 } },
  wsnare: { n: 'Make three wire snares', hours: .5, need: { wire: 1 }, give: { snare: 3 } },
  taps: { n: 'Whittle sap taps and buckets', hours: 2, need: { poles: 4 }, give: { taps: 4 } },
  bow: { n: 'Shape an ash bow', hours: 6, need: { poles: 2, cord: 3 }, give: { bow: 1, arrows: 8 }, once: true },
  arrows: { n: 'Make arrows', hours: 1.5, need: { poles: 2, cord: 1 }, give: { arrows: 6 } },
  jars: { n: 'Make bark water containers', hours: 2, need: { cord: 2 }, give: { jars: 1 }, once: true },
  coat: { n: 'Tan hides into a coat', hours: 8, need: { hide: 3, cord: 3 }, give: { coat: 1 }, once: true },
  mitts: { n: 'Sew fur mittens', hours: 3, need: { hide: 1, cord: 1 }, give: { mitts: 1 }, once: true },
};

// what turns up in town: [item or food id, min, max, weight]. Ids in FOODS are food; seed:x are seeds.
H.LOOT = {
  hardware: [['nails', 20, 40, 5], ['wire', 1, 3, 3], ['pipe', 1, 3, 3], ['glass', 1, 2, 2], ['cord', 3, 6, 3], ['hose', 1, 1, 1], ['hammer', 1, 1, 1], ['screwdriver', 1, 1, 1], ['batteries', 1, 2, 2], ['oil', 6, 12, 2], ['seed:carrots', 3, 5, 1], ['planks', 4, 8, 2]],
  grocery: [['canned', 1, 3, 6], ['dried', 1, 3, 4], ['salt', 2, 4, 2], ['seed:peas', 3, 5, 1], ['seed:beans', 3, 5, 1], ['batteries', 1, 1, 1], ['canjars', 4, 8, 1]],
  restaurant: [['canned', 1, 3, 4], ['dried', 1, 3, 3], ['salt', 2, 5, 3], ['pot', 1, 1, 2], ['canjars', 2, 6, 2], ['oil', 3, 8, 1]],
  pharmacy: [['meds', 1, 2, 4], ['vitamins', 1, 2, 3], ['batteries', 1, 2, 2], ['bar', 2, 5, 2]],
  sporting: [['rounds', 2, 5, 3], ['arrows', 4, 8, 2], ['rod', 1, 1, 2], ['blanket', 1, 1, 2], ['flashlight', 1, 1, 1], ['batteries', 1, 2, 2], ['coat', 1, 1, 1], ['bar', 2, 4, 2]],
  thrift: [['blanket', 1, 1, 3], ['coat', 1, 1, 2], ['mitts', 1, 1, 2], ['pot', 1, 1, 2], ['canjars', 3, 6, 2], ['cord', 2, 4, 2], ['lantern', 1, 1, 1]],
  gas: [['fuel', 5, 12, 4], ['oil', 4, 8, 2], ['bar', 1, 4, 3], ['batteries', 1, 1, 2], ['hose', 1, 1, 1]],
  feed: [['seed:corn', 3, 6, 3], ['seed:squash', 3, 5, 3], ['seed:potatoes', 3, 6, 3], ['seed:kale', 3, 5, 2], ['wire', 1, 2, 2], ['salt', 3, 6, 2], ['nails', 10, 20, 1]],
  home: [['canned', 1, 2, 5], ['dried', 1, 2, 3], ['cord', 1, 3, 2], ['nails', 5, 15, 2], ['batteries', 1, 1, 2], ['blanket', 1, 1, 1], ['meds', 1, 1, 1], ['canjars', 2, 4, 1], ['oil', 2, 5, 1], ['salt', 1, 2, 1], ['seed:squash', 1, 3, 1], ['screwdriver', 1, 1, .5]],
};
// things that are always somewhere in town: [building kind, item, quantity]
H.SURE = [
  ['hardware', 'hammer', 1], ['hardware', 'saw', 1], ['hardware', 'screwdriver', 1], ['hardware', 'crowbar', 1], ['hardware', 'nails', 60], ['hardware', 'wire', 6], ['hardware', 'pipe', 8], ['hardware', 'pump', 1], ['hardware', 'sink', 1], ['hardware', 'stovepipe', 2], ['hardware', 'glass', 4],
  ['feed', 'stove', 1], ['home', 'stove', 1], ['home', 'panel', 1], ['home', 'panel', 1], ['home', 'battery', 1], ['hardware', 'battery', 1], ['hardware', 'controller', 2], ['hardware', 'bulb', 4],
  ['gas', 'hose', 1], ['gas', 'fuel', 10], ['thrift', 'lantern', 1], ['sporting', 'flashlight', 1], ['sporting', 'rod', 1], ['pharmacy', 'vitamins', 2], ['restaurant', 'pot', 1], ['home', 'axe', 1],
];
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
