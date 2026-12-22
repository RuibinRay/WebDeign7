/*
 * LONGHAND: the brand as data. The site, the 3D bowl and the 2D drawings all read this file.
 *
 * CONCEPT VALUES. Everything below is written for the draft and must be replaced before this is a
 * real shop: prices, addresses, phone numbers, opening hours, times (12 hours, 40 seconds, 12 seconds),
 * the free refill, and the pull count given to each noodle shape (real benches vary).
 *
 * To open a new shop, add one object to LOCATIONS. Nothing else changes:
 *   status 'open'  → it can be ordered from; `out` lists menu ids that bench does not make,
 *                    `price` overrides a price there, `modes` says pickup and/or delivery
 *   status 'soon'  → it shows on the map and in the picker with a "tell me" form, and cannot be ordered from
 * With a single open shop the picker still works; it just has one choice.
 */
(function (root) {
  /* one dough, five widths: the number of pulls decides the shape */
  var PULLS = [
    { n: 4, id: 'belt', name: 'Belt', cn: '大宽', py: 'dà kuān', shape: 'flat', size: '25 mm wide', secs: 90, note: 'Wide as a belt and chewy. Holds on to chili oil.' },
    { n: 5, id: 'leek', name: 'Leek leaf', cn: '韭叶', py: 'jiǔ yè', shape: 'flat', size: '6 mm wide', secs: 70, note: 'Flat and narrow, the width of a leek leaf.' },
    { n: 6, id: 'second', name: 'Second thin', cn: '二细', py: 'èr xì', shape: 'round', size: '3 mm round', secs: 60, note: 'Round and springy. What the regulars order.' },
    { n: 7, id: 'thin', name: 'Thin', cn: '细', py: 'xì', shape: 'round', size: '2 mm round', secs: 50, note: 'The house standard for a clear broth.' },
    { n: 8, id: 'hair', name: 'Hair', cn: '毛细', py: 'máo xì', shape: 'round', size: '1 mm round', secs: 40, note: 'Fine as thread. Eat it fast; it drinks the broth.' },
  ];
  PULLS.forEach(function (p) { p.strands = Math.pow(2, p.n); });

  /* `tops` are drawn in this order in 2D and built in this order in 3D */
  var BOWLS = [
    { id: 'clear', no: '01', name: 'Clear Beef', cn: '清汤牛肉面', price: 13, pull: 7, kind: 'soup', heat: 1, tag: 'The original',
      line: 'The bowl the shop is built on.',
      text: 'Clear beef-bone broth, sliced shank, white radish, our chili oil, coriander and garlic sprouts.',
      broth: '#C9902E', tops: ['radish', 'beef', 'chili', 'herb'], bg: '#2140C4' },
    { id: 'braised', no: '02', name: 'Red-Braised Beef', cn: '红烧牛肉面', price: 15, pull: 6, kind: 'soup', heat: 2,
      line: 'Darker, deeper, slower.',
      text: 'Shank braised with soy, star anise and dried chilli until it gives. Bok choy and pickled mustard greens.',
      broth: '#7E3516', tops: ['chunk', 'greens', 'chili', 'herb'], bg: '#EE4318' },
    { id: 'dry', no: '03', name: 'Dry Toss', cn: '干拌面', price: 13, pull: 5, kind: 'dry', heat: 2,
      line: 'No broth. All chili oil.',
      text: 'Tossed with minced beef, chili oil, black vinegar, cucumber and crushed peanuts. A cup of broth on the side.',
      broth: null, tops: ['mince', 'cucumber', 'chili', 'peanut', 'herb'], bg: '#F0D48A' },
    { id: 'lamb', no: '04', name: 'Cumin Lamb', cn: '孜然羊肉拌面', price: 16, pull: 4, kind: 'dry', heat: 3,
      line: 'Belt-wide and wok-tossed.',
      text: 'Lamb seared with cumin, onion and long green pepper, over belt noodles.',
      broth: null, tops: ['lamb', 'pepper', 'onion', 'chili', 'herb'], bg: '#131F5E' },
    { id: 'tomato', no: '05', name: 'Tomato & Egg', cn: '西红柿鸡蛋面', price: 12, pull: 5, kind: 'soup', heat: 0, veg: 'Vegetarian',
      line: 'What gets cooked at home.',
      text: 'Soft scrambled egg in a quick tomato broth with spring onion. No meat.',
      broth: '#DA5527', tops: ['egg', 'tomato', 'herb'], bg: '#F6F2E9' },
    { id: 'mushroom', no: '06', name: 'Mushroom Clear', cn: '菌汤面', price: 13, pull: 8, kind: 'soup', heat: 1, veg: 'Vegan',
      line: 'The clear bowl, without the beef.',
      text: 'A twelve-hour broth of dried mushrooms and radish, seared king oyster, tofu skin and chili oil.',
      broth: '#B88A3E', tops: ['mushroom', 'radish', 'tofu', 'chili', 'herb'], bg: '#3F8F4F' },
  ];

  var EXTRAS = [
    { id: 'x-beef', name: 'More beef', cn: '加肉', price: 5 },
    { id: 'x-egg', name: 'Tea egg', cn: '加蛋', price: 2 },
    { id: 'x-greens', name: 'Bok choy', cn: '加菜', price: 2 },
  ];
  var HEAT = ['No chili', 'A little', 'Regular', 'Extra'];

  var SIDES = [
    { id: 'cucumber', name: 'Smashed cucumber', cn: '拍黄瓜', price: 5, text: 'Garlic, black vinegar, sesame oil.' },
    { id: 'potato', name: 'Cold shredded potato', cn: '凉拌土豆丝', price: 5, text: 'Crisp, sour and a little hot.' },
    { id: 'shank', name: 'Sliced shank plate', cn: '卤牛肉', price: 9, text: 'The beef from the broth, sliced cold.' },
    { id: 'teaegg', name: 'Tea egg', cn: '茶叶蛋', price: 2, text: 'Steeped overnight.' },
    { id: 'jar', name: 'Chili oil to take home', cn: '油泼辣子', price: 9, text: 'A 200 g jar of this morning’s batch.' },
  ];
  var DRINKS = [
    { id: 'apricot', name: 'Apricot-peel tea', cn: '杏皮茶', price: 4, text: 'Cold, tart, a little smoky.' },
    { id: 'eight', name: 'Eight treasures tea', cn: '八宝茶', price: 4, text: 'Hot. Dates, goji, longan, rock sugar.' },
    { id: 'plum', name: 'Sour plum drink', cn: '酸梅汤', price: 4, text: 'Cold and smoky-sweet.' },
    { id: 'soy', name: 'Fresh soy milk', cn: '豆浆', price: 3, text: 'Hot or cold, unsweetened.' },
  ];

  /* hours: [open, close] in 24 h, Sunday first (the same order as Date.getDay()) */
  var LOCATIONS = [
    { id: 'old-market', no: '01', name: 'Old Market', status: 'open',
      address: '12 Lantern Row, Old Market', phone: '(555) 010-0256',
      hours: [[11, 21], [11, 22], [11, 22], [11, 22], [11, 22], [11, 23], [11, 23]],
      modes: ['pickup', 'delivery'], pickupMins: 12, deliveryMins: 35, deliveryFee: 3,
      seats: '34 seats', note: 'The first bench. Full menu, and the pulling bench faces the door.',
      out: [], price: {}, map: { x: 31, y: 63 }, shot: 'shop' },
    { id: 'riverside', no: '02', name: 'Riverside', status: 'open',
      address: 'Pier 4, River Walk', phone: '(555) 010-0512',
      hours: [[11, 20], [11, 21], [11, 21], [11, 21], [11, 21], [11, 22], [11, 22]],
      modes: ['pickup'], pickupMins: 8,
      seats: '12 counter stools', note: 'A counter on the water. No wok at this bench, so no Cumin Lamb.',
      out: ['lamb', 'potato'], price: {}, map: { x: 69, y: 34 }, shot: 'counter' },
    { id: 'north-campus', no: '03', name: 'North Campus', status: 'soon', opens: 'Spring 2027',
      address: '3 College Green', note: 'Bench 03 is being built.',
      map: { x: 60, y: 82 } },
  ];

  var STEPS = [
    { id: 'mix', verb: 'Mix', time: '05:00', title: 'Flour, water, salt.', shot: 'mix',
      text: 'High-gluten wheat flour, cold water, salt, and a little alkaline water. That last one is what lets the dough stretch instead of tear.' },
    { id: 'rest', verb: 'Rest', time: '05:20', title: 'Kneaded, then left alone.', shot: 'rest',
      text: 'Twenty minutes of kneading, then the dough rests under a cloth. Twice. Nothing happens, which is the point: the gluten relaxes.' },
    { id: 'rope', verb: 'Rope', time: '07:00', title: 'Rolled into ropes and oiled.', shot: 'rope',
      text: 'Each rope is one portion. They wait on the bench in rows, glossy with oil so they do not skin over.' },
    { id: 'pull', verb: 'Pull', time: 'Your order', title: 'Eight pulls, twelve seconds.', shot: 'bench',
      text: 'Stretch, fold, twist, stretch. Each pull doubles the strands and halves their weight. Ask for fewer pulls and you get wider noodles.' },
    { id: 'boil', verb: 'Boil', time: '+ 0:12', title: 'Off the hands, into the pot.', shot: 'boil',
      text: 'Forty seconds for hair-thin, ninety for belt-wide. The water is never still and never salted.' },
    { id: 'ladle', verb: 'Ladle', time: '+ 1:00', title: 'Broth first, then the five colours.', shot: 'five',
      text: 'Clear broth, white radish, red chili oil, green herbs, yellow noodles. A bowl that is missing one goes back.' },
  ];

  /* 一清 二白 三红 四绿 五黄: how a bowl of Lanzhou beef noodles is judged */
  var FIVE = [
    { id: 'clear', n: '一', cn: '清', py: 'qīng', name: 'Clear', what: 'The broth', hex: '#D9A441',
      text: 'Beef bones and shank, simmered for twelve hours and skimmed until you can see the bottom of the bowl.' },
    { id: 'white', n: '二', cn: '白', py: 'bái', name: 'White', what: 'The radish', hex: '#FFFFFF',
      text: 'White radish cooked in the broth until it is sweet and nearly see-through.' },
    { id: 'red', n: '三', cn: '红', py: 'hóng', name: 'Red', what: 'The chili oil', hex: '#EE4318',
      text: 'Made every morning: hot oil poured over ground chilli and sesame. It floats. It should never cloud the broth.' },
    { id: 'green', n: '四', cn: '绿', py: 'lǜ', name: 'Green', what: 'The herbs', hex: '#3F8F4F',
      text: 'Coriander and garlic sprouts, cut after you order so they still smell green.' },
    { id: 'yellow', n: '五', cn: '黄', py: 'huáng', name: 'Yellow', what: 'The noodles', hex: '#F0D48A',
      text: 'Bright and faintly golden: the sign of a dough mixed right and pulled fast.' },
  ];

  var REASONS = [
    { n: '8', unit: 'pulls', title: 'Pulled after you order.', text: 'Not cut, not extruded, not made this morning. You can watch every one of them from the door.' },
    { n: '5', unit: 'widths', title: 'One dough, your width.', text: 'Belt, leek leaf, second thin, thin or hair. Same dough, same price, a different number of pulls.' },
    { n: '12', unit: 'hours', title: 'A broth you can see through.', text: 'Bones, shank, radish and a bag of spices, skimmed all night. Nothing added to thicken it or brighten it.' },
    { n: '40', unit: 'seconds', title: 'Fast because it is fresh.', text: 'Fresh noodles cook in under a minute. From ticket to bowl is about three.' },
    { n: '1', unit: 'free refill', title: 'More noodles, on us.', text: 'Still hungry? Hold up your bowl. The first extra portion of noodles is free at every bench.' },
    { n: '0', unit: 'freezers', title: 'Nothing from yesterday.', text: 'Dough is mixed each morning and the chili oil is made before we open. What is left at close goes home with the staff.' },
  ];

  var index = function (list) { return list.reduce(function (a, x) { a[x.id] = x; return a; }, {}); };
  var items = BOWLS.concat(SIDES, DRINKS, EXTRAS);
  var byId = index(items);
  var locById = index(LOCATIONS);
  var pullByN = PULLS.reduce(function (a, p) { a[p.n] = p; return a; }, {});
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var hh = function (h) { return (h < 10 ? '0' : '') + Math.floor(h) + ':' + (h % 1 ? '30' : '00'); };

  root.LONGHAND = {
    name: 'Longhand', line: 'Noodles pulled by hand, eight times, to order.',
    pulls: PULLS, pullByN: pullByN, bowls: BOWLS, extras: EXTRAS, heat: HEAT, sides: SIDES, drinks: DRINKS,
    locations: LOCATIONS, steps: STEPS, five: FIVE, reasons: REASONS,
    byId: byId, locById: locById, days: DAYS,
    isBowl: function (id) { return BOWLS.some(function (b) { return b.id === id; }); },
    openLocations: function () { return LOCATIONS.filter(function (l) { return l.status === 'open'; }); },
    /* what a bench sells, and for how much */
    soldAt: function (id, loc) { return !loc || loc.status !== 'open' ? false : (loc.out || []).indexOf(id) < 0; },
    priceAt: function (id, loc) { var p = loc && loc.price && loc.price[id]; return p != null ? p : byId[id].price; },
    money: function (n) { return '$' + (n % 1 ? n.toFixed(2) : String(n)); },
    hh: hh,
    /* is this bench open at `date`, and what should the status line say */
    statusOf: function (loc, date) {
      if (loc.status !== 'open') return { open: false, soon: true, text: 'Opens ' + loc.opens };
      var d = date || new Date(), day = d.getDay(), h = d.getHours() + d.getMinutes() / 60, t = loc.hours[day];
      if (h >= t[0] && h < t[1]) return { open: true, text: 'Open now · until ' + hh(t[1]) };
      if (h < t[0]) return { open: false, text: 'Closed · opens ' + hh(t[0]) };
      var next = loc.hours[(day + 1) % 7];
      return { open: false, text: 'Closed · opens ' + hh(next[0]) + ' tomorrow' };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
