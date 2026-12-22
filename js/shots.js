/*
 * LONGHAND: every picture and film the site needs, as data.
 *
 * One file feeds three things:
 *   1. the website (alt text, ratio, which drawing stands in until the photo exists)
 *   2. higgsfield/generate.mjs (prompt, model, aspect, reference images)
 *   3. shots.html (the shot sheet: copy a prompt into the Higgsfield app by hand)
 *
 * Consistency comes from reuse. The look blocks, the noodle and bowl descriptions and the backdrops
 * are pasted byte-identical into every prompt that needs them.
 *
 * The bowl is never invented by the image model. The site's own 3D bowl (js/bowl3d.js) is rendered to
 * higgsfield/refs/bowl.png and bowl-top.png from refs.html, and every photo of a bowl takes one of those
 * as its reference image, so the porcelain in the photos is the bowl on the site.
 *
 * Stages:  1  needs nothing generated (the kitchen, raw noodles, sides, the first frame of each film;
 *             the ladle film's first frame takes only the free bowl reference)
 *          2  needs a reference (every other shot with the bowl; the last frame of each film, made from its first frame)
 *          3  the two scroll films, each between a first and a last frame
 *
 * Plain script on purpose: the browser reads window.LONGHAND_SHOTS, Node reads it through vm.
 */
(function (root) {
  /* ───────────── LOOK BIBLE ───────────── */

  var TOP =
    'Photoreal premium food photography, medium-format camera looking straight down, 80mm lens, f/11, every strand and edge crisp. ' +
    'One large soft daylight key from the top-left, a soft, short contact shadow falling to the bottom-right. ' +
    'The surface is a seamless matte warm-white tabletop the colour of flour (#F6F2E9), completely clean. ' +
    'Colour-accurate and appetising, fine grain. Nothing in the frame except what is named.';

  var SIDE =
    'Photoreal premium food photography, medium-format camera, 90mm lens, f/8, three-quarter view from slightly above. ' +
    'One large soft key light from the back-left so that steam and broth glow, gentle fill from the front, a soft contact shadow. ' +
    'Seamless matte backdrop and surface in one flat colour: deep cobalt blue (#2140C4). Colour-accurate and appetising, fine grain, no haze.';

  var KITCHEN =
    'Photoreal documentary food photography, full-frame camera, 35mm lens, f/4, natural colour, fine film grain. ' +
    'A small open noodle kitchen: a brushed stainless-steel bench dusted with flour, a white tiled wall behind it, ' +
    'cool daylight from a street window on the left and one warm work lamp above the bench. ' +
    'Palette: steel grey, flour white, dough yellow, one accent of cobalt blue (#2140C4). No haze, no lens flare.';

  var CINE =
    'Photoreal food cinematography, 50mm lens, shot on ARRI Alexa 35, fine grain, locked-off camera, locked exposure and white balance.';

  var HANDS =
    'Only the cook’s forearms and hands are in the frame, sleeves rolled above the elbow, hands dusted with flour, a plain dark-blue apron out of focus behind them. No face.';

  var BOWL =
    'The bowl is exactly the bowl in the reference image: a wide white porcelain noodle bowl with a small foot and a flared rim, ' +
    'painted in cobalt blue with one band of three wavy lines below the rim and a thin blue line just inside the rim. ' +
    'Same shape, same proportions, same painted band. Do not redesign it.';

  var NEG = 'No text, no letters, no numbers, no logos anywhere in the frame, no watermark.';

  /* ───────────── NOODLES AND BOWLS (described the same way every time) ───────────── */

  var NOODLE = {
    4: 'belt-wide hand-pulled wheat noodles: flat ribbons about 25 mm wide, pale golden-yellow and glossy, with slightly uneven hand-made edges',
    5: 'flat hand-pulled wheat noodles about 6 mm wide, the width of a leek leaf, pale golden-yellow and glossy',
    6: 'round hand-pulled wheat noodles about 3 mm thick, pale golden-yellow, glossy and springy',
    7: 'thin round hand-pulled wheat noodles about 2 mm thick, pale golden-yellow and glossy',
    8: 'hair-thin round hand-pulled wheat noodles about 1 mm thick, pale golden-yellow, in a fine tangled nest',
  };
  var PULL_NAME = { 4: 'Belt', 5: 'Leek leaf', 6: 'Second thin', 7: 'Thin', 8: 'Hair' };
  var DISH = {
    clear: 'a clear, light amber beef broth you can see through; a nest of {n}; five thin slices of braised beef shank fanned on one side; five thin, half-translucent slices of white radish; a spoonful of red chili oil floating in small pools with dark chili flakes; chopped coriander and green garlic sprouts on top',
    braised: 'a dark red-brown braised-beef broth; a nest of {n}; six chunks of braised beef shank; three halves of baby bok choy; small pools of red chili oil; chopped coriander',
    dry: 'no broth; a mound of {n}, glossy with red chili oil; minced beef in the middle; thin matchsticks of cucumber; crushed roasted peanuts; dark chili flakes; chopped coriander',
    lamb: 'no broth; a mound of {n}; thin slices of seared lamb dusted with cumin; strips of long green pepper; arcs of white onion; dark chili flakes; chopped coriander',
    tomato: 'a bright red-orange tomato broth; a nest of {n}; soft yellow curds of scrambled egg; wedges of cooked tomato; chopped spring onion',
    mushroom: 'a clear, light amber mushroom broth; a nest of {n}; five seared slices of king oyster mushroom; thin slices of white radish; strips of tofu skin; small pools of red chili oil; chopped coriander',
  };
  var BOWLS = [
    { id: 'clear', name: 'Clear Beef', pull: 7 }, { id: 'braised', name: 'Red-Braised Beef', pull: 6 }, { id: 'dry', name: 'Dry Toss', pull: 5 },
    { id: 'lamb', name: 'Cumin Lamb', pull: 4 }, { id: 'tomato', name: 'Tomato & Egg', pull: 5 }, { id: 'mushroom', name: 'Mushroom Clear', pull: 8 },
  ];
  var dish = function (b) { return DISH[b.id].replace('{n}', NOODLE[b.pull]); };
  var REF = 'higgsfield/refs/bowl.png', REF_TOP = 'higgsfield/refs/bowl-top.png', REF_MARK = 'higgsfield/refs/mark.png';
  var CHILI = '#EE4318';
  var FLOUR = '#F6F2E9', COBALT = '#2140C4', STEEL = '#B9C0D0';

  var gpt = function (o, quality) { o.model = 'gpt_image_2_6'; o.params = { resolution: '2k', quality: quality || 'high' }; return o; };
  var soul = function (o) { o.model = 'soul_cinematic'; o.params = { quality: '2k' }; return o; };
  var shots = [];

  /* ───────────── STAGE 1: the kitchen, raw noodles, sides. No reference. ───────────── */
  shots.push(
    soul({
      id: 'mix', stage: 1, aspect: '3:4', art: 'mix', bg: STEEL,
      used: ['Home: process, steps 1 and 2'],
      alt: 'Flour and water being mixed in a steel bowl.',
      brief: 'Step 1: a steel bowl of flour with a well of water in the middle, one floured hand starting to mix.',
      prompt: KITCHEN + ' Seen from above at an angle: a wide stainless-steel mixing bowl of white flour on the bench, a well of water in the middle, ' +
        'one floured hand drawing flour into the water. A scatter of flour on the steel around the bowl. ' + NEG,
    }),
    soul({
      id: 'rope', stage: 1, aspect: '3:4', art: 'rope', bg: STEEL,
      used: ['Home: process, step 3'],
      alt: 'Oiled ropes of dough lying in rows on a steel bench.',
      brief: 'Step 3: eight oiled ropes of dough in a neat row on the bench, half covered by a white cloth.',
      prompt: KITCHEN + ' Eight ropes of pale yellow wheat dough, each about 30 cm long and as thick as a thumb, glossy with oil, ' +
        'lying side by side in a neat row on the steel bench. A white cotton cloth is folded back over the far half of the row. No people. ' + NEG,
    }),
    soul({
      id: 'bench', stage: 1, aspect: '3:2', art: 'bench', bg: STEEL,
      used: ['Home: process, step 4'],
      alt: 'A cook stretches a rope of dough over a floured steel bench.',
      brief: 'Step 4: the bench mid-pull. Forearms and hands stretch one rope of dough a metre wide above the flour.',
      prompt: KITCHEN + ' ' + HANDS + ' The cook stretches a single rope of pale yellow dough between both hands, about one metre wide, sagging slightly in the middle, ' +
        'just above the floured bench. A puff of flour hangs in the lamp light. ' + NEG,
    }),
    soul({
      id: 'boil', stage: 1, aspect: '3:4', art: 'pot', bg: '#8791A8',
      used: ['Home: process, step 5'],
      alt: 'Fresh noodles dropping into a large pot of boiling water.',
      brief: 'Step 5: a big steel pot at a rolling boil, a skein of fresh noodles just going in, steam.',
      prompt: KITCHEN + ' Seen from above at an angle: a large stainless-steel pot of water at a rolling boil. A skein of freshly pulled thin wheat noodles ' +
        'is dropping from the top of the frame into the water. White steam rises and catches the warm lamp light. No people. ' +
        'Keep the window out of the frame: only the pot, the steel bench and white tiles. No signs, posters or painted glass. ' + NEG,
    }),
    soul({
      id: 'shop', stage: 1, aspect: '3:2', art: 'shop', bg: FLOUR,
      used: ['Home: benches, Old Market'],
      alt: 'The front of a small noodle shop with its pulling bench in the window.',
      brief: 'Bench 01: a narrow shopfront on an old market street at dusk. Blue fascia, warm light, the pulling bench in the window, a split curtain in the doorway.',
      prompt: 'Photoreal architectural street photography, full-frame camera, 28mm lens, f/5.6, dusk, natural colour, fine grain. ' +
        'A narrow shopfront on a quiet old market street: a plain cobalt-blue (#2140C4) fascia above, a large window on the left through which a floured ' +
        'steel bench and a cook’s forearms pulling noodles can be seen, and an open doorway on the right hung with a short split curtain of pale wheat-coloured cotton. ' +
        'Warm light spills onto the pavement. The fascia is blank. No people in the street. ' + NEG,
    }),
    soul({
      id: 'counter', stage: 1, aspect: '3:2', art: 'counter', bg: FLOUR,
      used: ['Home: benches, Riverside'],
      alt: 'A small noodle counter with stools on a riverside walk.',
      brief: 'Bench 02: a twelve-stool counter kiosk on a river walk, daylight, water behind, blue fascia.',
      prompt: 'Photoreal architectural street photography, full-frame camera, 28mm lens, f/5.6, bright overcast daylight, natural colour, fine grain. ' +
        'A small open-fronted noodle counter on a riverside promenade: a plain cobalt-blue (#2140C4) fascia, a pale timber counter with a row of simple black stools, ' +
        'a steel bench and steaming pot behind the counter, the river and a low footbridge in the background. The fascia is blank. No people. ' + NEG,
    }),
    gpt({
      id: 'five', stage: 1, aspect: '3:2', art: 'five', bg: FLOUR,
      used: ['Home: process, step 6'],
      alt: 'Five small dishes: clear broth, white radish, red chili oil, green herbs, yellow noodles.',
      brief: 'The five colours, one per small white dish, in a row from left to right: clear, white, red, green, yellow.',
      prompt: TOP + ' Five small plain white porcelain dishes in one straight row across the frame, evenly spaced. From left to right they hold: ' +
        'clear light amber beef broth; thin slices of white radish; glossy red chili oil with dark flakes; chopped coriander and green garlic sprouts; ' +
        'a small nest of ' + NOODLE[7] + '. ' + NEG,
    }),
    gpt({
      id: 'sides', stage: 1, aspect: '3:2', art: 'sides', bg: FLOUR,
      used: ['Home: menu, sides'],
      alt: 'Three small plates: smashed cucumber, shredded potato, sliced beef shank.',
      brief: 'Three small white plates from above: smashed cucumber, cold shredded potato, sliced shank.',
      prompt: TOP + ' Three small plain white porcelain plates arranged in a loose triangle: smashed cucumber with garlic and sesame; ' +
        'a tangle of fine, pale yellow shredded potato with a few red chili threads; overlapping thin slices of cold braised beef shank. ' + NEG,
    }),
    gpt({
      id: 'tea', stage: 1, aspect: '1:1', art: 'tea', bg: FLOUR,
      used: ['Home: menu, drinks'],
      alt: 'A cup of eight treasures tea seen from above.',
      brief: 'Eight treasures tea from above: a white lidded cup, amber tea, red dates, goji berries, longan and rock sugar.',
      prompt: TOP + ' One white porcelain tea bowl, seen straight down, filled with clear amber tea in which float two red dates, a few goji berries, ' +
        'a dried longan, chrysanthemum petals and a piece of rock sugar. Its lid rests on the table beside it. ' + NEG,
    }),
    gpt({
      id: 'jar', stage: 1, aspect: '3:4', art: 'jar', bg: COBALT,
      used: ['Home: why us', 'Home: menu, sides'],
      alt: 'A glass jar of red chili oil.',
      brief: 'The chili oil: a plain glass jar with a black lid, red oil above a layer of dark chili and sesame. No label.',
      prompt: SIDE + ' A plain, straight-sided glass jar with a matte black screw lid, standing in the centre of the frame. It holds bright red chili oil ' +
        'above a settled layer of dark red ground chilli and sesame seeds. The glass is completely unlabelled. A small white spoon of the oil lies beside it. ' + NEG,
    }),
    gpt({
      id: 'pull-start', stage: 1, aspect: '16:9', art: 'hands', pulls: 0, bg: '#0B1236', priority: true,
      used: ['Home: first frame of the pull film'],
      alt: 'Two floured hands hold a single thick rope of dough stretched wide.',
      brief: 'First frame: two hands hold ONE thick rope of dough at arm’s length across the right two-thirds of the frame. The left third is dark and empty.',
      prompt: CINE + ' A dark noodle kitchen, a floured steel bench along the bottom of the frame, a deep navy-black background (#0B1236). ' +
        'One hard warm key light from above and behind makes the dough and the flour dust glow. ' + HANDS + ' ' +
        'The two hands hold a single thick rope of pale yellow dough, stretched about one metre wide across the right two-thirds of the frame and sagging slightly in the middle. ' +
        'The left third of the frame is empty dark background. ' + NEG,
    })
  );

  /* the five widths, raw, as nests on flour */
  [4, 5, 6, 7, 8].forEach(function (n) {
    shots.push(gpt({
      id: 'nest-' + n, stage: 1, aspect: '1:1', art: 'nest', pull: n, bg: FLOUR,
      used: ['Home: choose your pull', 'Bowl page: the pull'],
      alt: 'A nest of raw ' + PULL_NAME[n].toLowerCase() + ' noodles.',
      brief: PULL_NAME[n] + ' (' + n + ' pulls): one loose nest of raw noodles on the flour-white surface, dusted with flour.',
      prompt: TOP + ' One loose, round nest of raw, uncooked ' + NOODLE[n] + ', lightly dusted with flour, in the centre of the frame with even space around it. ' + NEG,
    }));
  });

  /* ───────────── STAGE 2: every shot with the bowl. Reference: the site's 3D bowl. ───────────── */
  BOWLS.forEach(function (b) {
    shots.push(
      gpt({
        id: b.id + '-top', stage: 2, aspect: '1:1', art: 'bowl', bowl: b.id, pull: b.pull, bg: FLOUR, refs: [REF_TOP], priority: b.id === 'clear',
        used: ['Home: menu', b.name + ' page'],
        alt: 'A bowl of Longhand ' + b.name + ' seen from above.',
        brief: b.name + ' from straight above on the flour-white surface. The bowl fills most of the frame.',
        prompt: TOP + ' ' + BOWL + ' The bowl sits in the exact centre and fills about 85% of the frame, seen from straight above. It holds: ' + dish(b) + '. ' + NEG,
      }),
      gpt({
        id: b.id + '-lift', stage: 2, aspect: '4:5', art: 'lift', bowl: b.id, pull: b.pull, bg: COBALT, refs: [REF],
        used: [b.name + ' page'].concat(b.id === 'clear' ? ['Home: why us', 'Social card'] : []),
        alt: 'Chopsticks lift noodles out of a bowl of ' + b.name + '.',
        brief: b.name + ': the bowl low in the frame on cobalt blue, dark wooden chopsticks lifting a bunch of noodles straight up, steam.',
        prompt: SIDE + ' ' + BOWL + ' The bowl sits in the lower half of the frame. It holds: ' + dish(b) + '. ' +
          'A pair of plain dark wooden chopsticks enters from the upper right and lifts a bunch of the noodles straight up out of the bowl, strands hanging and glistening. ' +
          'Thin steam rises. No hand in the frame. ' + NEG,
      })
    );
  });

  shots.push(
    gpt({
      /* stage 1 although it shows the bowl: its only input is the free bowl reference, and ladle-end (stage 2) is made from it */
      id: 'ladle-start', stage: 1, aspect: '16:9', art: 'bowl', bowl: 'clear', pull: 7, fill: 'noodles', bg: '#0B1236', refs: [REF],
      used: ['Home: first frame of the ladle film'],
      alt: 'A bowl holding only a nest of fresh noodles.',
      brief: 'First frame: the bowl on the right with only noodles in it, no broth yet. The left 40% is dark and empty.',
      prompt: CINE + ' A steel pass in a dark noodle kitchen, deep navy-black background (#0B1236), one hard warm key light from above and behind. ' +
        BOWL + ' The bowl stands in the right half of the frame, seen from a three-quarter angle above. It holds only a nest of freshly boiled ' + NOODLE[7] +
        ', steaming, with no broth and no toppings. The left 40% of the frame is empty dark background. ' + NEG,
    }),
    gpt({
      id: 'ladle-end', stage: 2, aspect: '16:9', art: 'bowl', bowl: 'clear', pull: 7, bg: '#0B1236', refs: ['higgsfield/renders/ladle-start.png', REF],
      used: ['Home: last frame of the ladle film'],
      alt: 'The finished bowl: clear broth, radish, beef, chili oil and herbs over the noodles.',
      brief: 'Last frame: the same bowl, same framing, now finished with all five colours.',
      prompt: 'The same kitchen, the same bowl in the same position and the same camera angle and light as the first reference image, a few seconds later. ' + BOWL +
        ' The bowl now holds: ' + dish(BOWLS[0]) + '. Thin steam rises. The left 40% of the frame is still empty dark background. ' + NEG,
    }),
    gpt({
      id: 'pull-end', stage: 2, aspect: '16:9', art: 'hands', pulls: 8, bg: '#0B1236', refs: ['higgsfield/renders/pull-start.png'],
      used: ['Home: last frame of the pull film'],
      alt: 'The same hands hold a wide skein of hair-thin noodles.',
      brief: 'Last frame: the same hands, bench, light and framing, now holding a wide skein of hundreds of hair-thin strands.',
      prompt: 'The same kitchen, the same hands, bench, camera position and light as the reference image, a few seconds later. ' +
        'The two hands now hold a wide skein of hundreds of hair-thin strands of pale yellow noodle, stretched about one metre wide across the right two-thirds of the frame, ' +
        'the strands fanning out and sagging in the middle like the strings of a harp. A cloud of flour dust hangs in the light. ' +
        'The left third of the frame is still empty dark background. ' + NEG,
    })
  );

  /* ───────────── v2 (2026-12-22): the rest step, the pot film's frames, the last bowl's frames ───────────── */
  shots.push(
    soul({
      id: 'rest', stage: 1, aspect: '3:4', art: 'rest', bg: STEEL,
      used: ['Home: process, step 2'],
      alt: 'A ball of dough resting under a white cloth on the steel bench.',
      brief: 'Step 2: one smooth ball of kneaded dough on the floured bench, a white cotton cloth half pulled back over it.',
      prompt: KITCHEN + ' Seen from above at an angle: one large smooth ball of kneaded pale yellow wheat dough on the floured steel bench, ' +
        'glossy and soft, a plain white cotton cloth folded half back off it. A light scatter of flour around it. No people. ' +
        'Keep the window out of the frame: only the bench and white tiles. No signs, posters or painted glass. ' + NEG,
    }),
    gpt({
      id: 'pot-start', stage: 1, aspect: '16:9', art: 'pot', bg: '#0B1236',
      used: ['Home: first frame of the pot film'],
      alt: 'Hands hold a skein of fresh noodles over a pot at a rolling boil.',
      brief: 'First frame: a steel pot at a rolling boil on the right, the cook’s hands holding a skein of fresh thin noodles just above the water. Left 40% dark.',
      prompt: CINE + ' A dark noodle kitchen, deep navy-black background (#0B1236), one hard warm key light from above and behind, white steam glowing in it. ' +
        'A large stainless-steel pot of water at a rolling boil stands in the right half of the frame, seen from a three-quarter angle above. ' + HANDS +
        ' The two hands hold a skein of freshly pulled ' + NOODLE[7] + ' stretched between them just above the boiling water, the strands about to drop in. ' +
        'The left 40% of the frame is empty dark background. ' + NEG,
    }),
    gpt({
      id: 'pot-end', stage: 2, aspect: '16:9', art: 'pot', bg: '#0B1236', refs: ['higgsfield/renders/pot-start.png'],
      used: ['Home: last frame of the pot film'],
      alt: 'A wire strainer lifts a nest of cooked noodles out of the boiling pot.',
      brief: 'Last frame: same pot, same framing, forty seconds later: a bamboo-handled wire strainer lifts a dripping nest of cooked noodles out of the water.',
      prompt: 'The same kitchen, the same pot in the same position and the same camera angle and light as the reference image, forty seconds later. ' +
        'The hands are gone. A wide wire-mesh strainer with a long bamboo handle, entering from the upper right, lifts a nest of cooked, glossy ' + NOODLE[7] +
        ' out of the boiling water, water streaming off it, thick steam rising. The left 40% of the frame is still empty dark background. ' + NEG,
    }),
    gpt({
      id: 'last-start', stage: 2, aspect: '16:9', art: 'bowl', bowl: 'clear', pull: 7, bg: CHILI, refs: ['higgsfield/renders/clear-top.png', REF_TOP],
      used: ['Home: first frame of the last-bowl film (closer)'],
      alt: 'A full bowl of Clear Beef from above on a chili-red table.',
      brief: 'First frame: the full Clear Beef bowl from straight above, in the right half of the frame, on a flat chili-red surface. Left half empty red.',
      prompt: TOP.replace('a seamless matte warm-white tabletop the colour of flour (#F6F2E9)', 'a seamless matte tabletop in one flat chili red (#EE4318)') + ' ' + BOWL +
        ' The bowl is exactly the bowl of noodles in the first reference image, with the same toppings in the same places. Seen from straight above, it sits in the right half of the frame, ' +
        'centred at 68% of the width, and fills about 80% of the frame height. A pair of plain dark wooden chopsticks rests across the right of the rim. ' +
        'The left half of the frame is empty red surface. It holds: ' + dish(BOWLS[0]) + '. ' + NEG,
    }),
    gpt({
      id: 'last-end', stage: 3, aspect: '16:9', art: 'bowl', bowl: 'clear', pull: 7, fill: 'empty', bg: CHILI, refs: ['higgsfield/renders/last-start.png', REF_MARK],
      used: ['Home: last frame of the last-bowl film (closer)'],
      alt: 'The same bowl, finished: empty, with the Longhand mark painted on the bottom.',
      brief: 'Last frame: the same bowl, same framing, eaten. A little broth, a few herbs, and the looped L mark painted in cobalt on the bottom of the bowl.',
      prompt: 'The same table, the same bowl in the same position, the same camera straight above and the same light as the first reference image, after the meal. ' + BOWL +
        ' The bowl is now empty: every noodle and topping has been eaten. Only a shallow film of amber broth, two or three green herb leaves and a few drops of red chili oil are left. ' +
        'On the white bottom of the bowl, in the centre, the looped mark from the second reference image is hand-painted in the same cobalt blue as the band, about a quarter of the bowl’s width, ' +
        'seen clearly through the thin broth. The chopsticks rest across the right of the rim as before. The left half of the frame is empty red surface. ' + NEG,
    })
  );

  /* ───────────── STAGE 3: the scroll films ───────────── */
  var films = [
    {
      id: 'film-pull', kind: 'film', stage: 3, model: 'kling4_0', aspect: '16:9', name: 'pull',
      params: { mode: 'image-to-video', duration: 10, resolution: '1080p' },
      start: 'pull-start', end: 'pull-end', focus: 0.68, art: 'hands', bg: '#0B1236',
      used: ['Home: the bench, scrubbed by scrolling'],
      alt: 'A cook pulls one rope of dough into hundreds of strands.',
      brief: 'One locked shot, 10 s: stretch, fold, twist, stretch, again and again, until the rope is a skein of hair-thin strands.',
      beats: [
        { at: 0, text: 'One rope, oiled, off the bench.' },
        { at: 0.2, text: 'Stretched to arm’s length.' },
        { at: 0.42, text: 'Fold, twist, stretch again.' },
        { at: 0.68, text: 'Every pull doubles the strands.' },
        { at: 0.9, text: 'Eight pulls. Into the pot.' },
      ],
      prompt:
        'One continuous shot, no cuts, locked-off camera. The cook pulls noodles by hand: the hands stretch the rope of dough wide, swing together so the dough folds into a loop, ' +
        'catch the loop, and stretch wide again, over and over in a steady rhythm. With every stretch the strands double in number and become thinner, ' +
        'until the hands hold a wide skein of hundreds of hair-thin strands. Flour dust drifts in the light. Natural speed, constant exposure, crisp detail. No text, no logos.',
    },
    {
      id: 'film-ladle', kind: 'film', stage: 3, model: 'kling4_0', aspect: '16:9', name: 'ladle',
      params: { mode: 'image-to-video', duration: 5, resolution: '1080p' },
      start: 'ladle-start', end: 'ladle-end', focus: 0.68, art: 'bowl', bg: '#0B1236',
      used: ['Home: the ladle, scrubbed by scrolling'],
      alt: 'Clear broth is ladled over noodles and the bowl is finished.',
      brief: 'Macro, 5 s: a ladle of clear broth pours over the noodles, then radish, beef, chili oil and herbs land in turn.',
      beats: [
        { at: 0, text: 'Noodles, straight from the pot.' },
        { at: 0.24, text: 'One. Clear broth.' },
        { at: 0.46, text: 'Two. White radish.' },
        { at: 0.66, text: 'Three. Red chili oil.' },
        { at: 0.84, text: 'Four, five. Green herbs on yellow noodles.' },
      ],
      prompt:
        'One continuous shot, no cuts, locked-off camera. A steel ladle enters from the top and pours clear amber broth over the noodles until the bowl is nearly full. ' +
        'Then, in turn, slices of white radish and beef are laid on, a spoon of red chili oil is poured in and spreads into small floating pools, and chopped green herbs are dropped on top. ' +
        'Steam rises throughout. Slightly slowed, natural motion, constant exposure, crisp detail. No text, no logos.',
    },
    {
      id: 'film-pot', kind: 'film', stage: 4, model: 'kling4_0', aspect: '16:9', name: 'pot',
      params: { mode: 'image-to-video', duration: 5, resolution: '1080p' },
      start: 'pot-start', end: 'pot-end', focus: 0.68, art: 'pot', bg: '#0B1236',
      used: ['Home: forty seconds in the pot, scrubbed by scrolling'],
      alt: 'Fresh noodles drop into boiling water, swirl, and are lifted out cooked.',
      brief: '5 s: the skein drops into the rolling boil, the strands swirl and turn glossy, a strainer lifts them out.',
      beats: [
        { at: 0, text: 'Off the hands.' },
        { at: 0.22, text: 'Into a rolling boil.' },
        { at: 0.5, text: 'The strands open and turn glossy.' },
        { at: 0.82, text: 'Out at forty seconds. Not forty-five.' },
      ],
      prompt:
        'One continuous shot, no cuts, locked-off camera. The hands let go and the skein of fresh noodles drops into the boiling water. The hands leave the frame. ' +
        'The strands sink, swirl and open out in the rolling boil, turning glossy and slightly translucent, steam pouring up through the warm light. ' +
        'Then a wire-mesh strainer with a long bamboo handle comes in from the upper right and lifts the cooked noodles out, water streaming off them. ' +
        'Natural speed, constant exposure, crisp detail. No text, no logos.',
    },
    {
      id: 'film-last', kind: 'film', stage: 4, model: 'kling4_0', aspect: '16:9', name: 'last',
      params: { mode: 'image-to-video', duration: 5, resolution: '1080p' },
      start: 'last-start', end: 'last-end', focus: 0.62, art: 'bowl', bg: CHILI,
      used: ['Home: the closer, the bowl emptied by scrolling'],
      alt: 'A bowl of noodles is eaten until the mark on its bottom shows.',
      brief: '5 s, straight down: chopsticks lift the noodles out again and again until the bowl is empty and the painted mark shows.',
      beats: [
        { at: 0, text: 'One bowl.' },
        { at: 0.35, text: 'Eaten while the strands are tight.' },
        { at: 0.8, text: 'The bottom of every bowl.' },
      ],
      prompt:
        'One continuous shot, no cuts, locked-off camera looking straight down. A hand with plain dark wooden chopsticks comes in from the top of the frame and lifts noodles up and out of the frame, ' +
        'again and again in a steady rhythm, then the beef, radish and herbs, until the bowl is empty. The broth level drops and the painted mark on the bottom of the bowl appears through the last thin broth. ' +
        'The bowl does not move. Gentle steam at first. Natural speed, constant exposure, crisp detail. No text, no logos.',
    },
  ];

  /* the bowl, rendered from the site's own 3D model: free, made from refs.html, used as references above */
  var refs = [
    { id: 'bowl', file: REF, view: 'side', brief: 'The empty Longhand bowl from the side, showing the painted band, rendered from the 3D model. Not generated.' },
    { id: 'bowl-top', file: REF_TOP, view: 'top', brief: 'The empty Longhand bowl from straight above, rendered from the 3D model. Not generated.' },
  ];

  var all = shots.concat(films);
  root.LONGHAND_SHOTS = {
    look: { TOP: TOP, SIDE: SIDE, KITCHEN: KITCHEN, CINE: CINE, HANDS: HANDS, BOWL: BOWL, NEG: NEG },
    noodle: NOODLE, dish: DISH,
    shots: shots, films: films, refs: refs, models3d: [],
    all: all,
    byId: all.reduce(function (a, s) { a[s.id] = s; return a; }, {}),
  };
})(typeof window !== 'undefined' ? window : globalThis);
