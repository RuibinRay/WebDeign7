# Longhand

A concept brand and website for a hand-pulled noodle shop. One rope of dough is pulled eight times into 256 strands after you order; the site lets the visitor do the pulling by scrolling. Ordering follows a location ("a bench"), because the shop is meant to open more than one.

**Live at https://ruibinray.github.io/WebDeign7/** (repo `RuibinRay/WebDeign7`; every push to `main` redeploys through `.github/workflows/pages.yml`).

Plain HTML, CSS and JS. No build step to view it. **Everything is generated: 36 photographs and four scroll films, 152.71 credits in all** (v1 on 2026-11-20, the v2 scroll pass on 2026-12-22). Scrolling plays the films frame by frame.

```
node tools/serve.mjs          → http://localhost:4185/
```

| Page | What it is |
|---|---|
| `index.html` | The site: the pull, the idea, the bench film, six steps, the ladle film, the bowl in 3D, the menu, choose your pull, why us, benches |
| `bowl.html?b=clear` | One bowl: 3D viewer, width, chili oil, extras, add to order (`clear`, `braised`, `dry`, `lamb`, `tomato`, `mushroom`) |
| `breakdown.html` | The brand breakdown: idea, name, palette, type, every scroll transition and why |
| `shots.html` | Every prompt, model, aspect and reference, with copy buttons |
| `refs.html` | Renders the 3D bowl into the two free reference images |

## The idea in one line

Every pull doubles the strands: 1, 2, 4 … 256. That count is the hero, the menu option (choose your pull), the pricing rule (any width, same price) and the argument (“counted, not claimed”).

## What moves

1. **The strand writes the name** on load, then **scroll pulls it straight** into a rope of dough.
2. **Eight pulls**: hands together, fold, hands apart. Every strand splits in two. A 正 tally and a counter keep score, and the counter's typeface is pulled wider each time.
3. **The curtain**: the 256 strands are thrown across the screen like a noodle-shop door curtain, then part.
4. **Pulled headlines**: every word arrives at the narrowest width the typeface has and stretches into place.
5. **Slack seams**: strands hang loose between sections and go taut as you scroll past.
6. **Four scroll films** that scrolling scrubs, with a timeline and beat read-out: the pull, **forty seconds in the pot** (with a clock that counts the real cooking seconds and turns red at 40), the ladle, and **the last bowl** (the closer: the bowl is eaten from above until the Longhand mark painted on its bottom shows, then the order button).
7. **Six steps on one strand** that fills as you read; each step's picture drops in over the last one with a slow push-in.
8. **The bowl taken apart in 3D**, one of the five colours at a time, ending with chopsticks lifting the noodles.
9. **Menu → bowl page morph**, and a 3D viewer you can drag (Turn, Top, Lift, Apart). Changing the pull rebuilds the noodles.
10. **The gauge**: a strand down the page edge as long as what you have read.
11. **Settle and step**: shortly after scrolling stops, a pinned scene eases to its nearest resting state (a finished pull, one colour of the bowl). Left and right arrow keys step from rest to rest.
12. **Everything round can be turned**: the 3D bowl is grabbable in the scroll scene and on the bowl pages (drag, momentum, arrow keys), and the bowls on the menu spin under the cursor. Scrolling turns them too (`--sa`, added to the drag angle `--da`), and steam rises off each one.
13. **Dough stretch**: scroll fast and the big headlines stretch along the scroll, then spring back (scroll speed in `common.js`, written as a transform onto only the headlines on screen).
14. **Counted numbers**: the why-us numbers count up as they arrive; powers of two count by doubling.

Desktop gets full motion by default, with a faint “Reduce motion” at the top right (and in the footer) that remembers the choice. Phones follow the system setting.

## Keeping it smooth (2026-12-23)

Measured with `node tools/scroll-profile.mjs <url>` in real Chrome on an Intel UHD laptop. Before: 4 to 7 frames a second after the hero, with one freeze of 4.3 s. After: about 60 to 100, worst freeze about 0.15 s. Same motion.

- **The hero drew all 256 strands on every scroll frame, even off screen, at up to 180 ms each.** That was the main cause. The strands are now drawn by the GPU (`Strands` in `js/pull.js`, WebGL 2, the old 2D drawing as fallback), and a scene that has not moved is not drawn.
- **Steam** animated `<path>`s, which restyled and laid out the page on every frame. Each wisp is now its own layer and pauses off screen (`UI.live`).
- **Films** decode frames ahead of the playhead, off the main thread, and free them two screens away.
- **The 3D bowl** compiles its shaders in the background (`prepare` in `js/src/bowl3d.src.js`) and is built while the page is still.
- **Positions are measured once** (`UI.box`), not once per scene per frame.
- **Photos that wipe in** (`.rv-clip`: the six steps, why us, the bowl page) never appeared for real visitors: a fully clipped element never counts as intersecting. They now reveal by position. `?sync` skips reveals, so it hid this: check reveals with real scrolling.

## Ordering by location

The order belongs to one bench, and everything is read from that bench: menu, prices, hours, pickup and delivery, queue time.

- With one open shop, “Order” goes straight to the menu. With two or more, the first “Order” asks “Which bench?” once.
- A bowl the chosen bench does not make is shown dimmed with “Change bench”. Changing bench never drops items: they stay, marked, and the order cannot be sent until they are fixed.
- Shops that are not open yet appear on the map and in the picker with a “tell me when” field.
- The order sheet has pickup/delivery, a time slot built from that bench's hours, a width picker and quantity per line, and ends in a handwritten ticket.
- **It is front end only.** The order lives in `localStorage` (`longhand.order`). Nothing is sent and nothing is charged. A real version needs a backend, payments and a kitchen display.

**To add a shop**, add one object to `LOCATIONS` in `js/data.js`:

```js
{ id: 'hilltop', no: '04', name: 'Hilltop', status: 'open',            // or 'soon' with opens: 'Autumn 2027'
  address: '…', phone: '…',
  hours: [[11, 21], [11, 22], …],                                      // Sunday first, 24 h
  modes: ['pickup', 'delivery'], pickupMins: 10, deliveryMins: 30, deliveryFee: 3,
  seats: '20 seats', note: '…',
  out: ['lamb'],                                                       // menu ids this bench does not make
  price: { clear: 14 },                                                // prices that differ here
  map: { x: 50, y: 50 }, shot: 'shop' }                                // pin position in %, photo slot
```

The picker, map pin, benches list, footer and order sheet pick it up. Not built yet: sorting benches by distance from the visitor (it needs real coordinates and location permission).

## What each piece is before and after generation

| Piece | Nothing generated | Stills only | With the films (**now**) |
|---|---|---|---|
| Picture slots (31) | A drawing of the subject on the shot's backdrop, with a small “photo pending” tag | The photograph | **The photograph** |
| Scroll films (2) | The two drawn stand-ins crossfade; the HUD reads the storyboard beats | Slow push-in crossfade between the real first and last frames | **Frame sequence drawn on a canvas, scrubbed by scroll** |
| The hero | Drawn in code. It stays this way | Same | Same |
| The 3D bowl | Real-time, built from `js/data.js` (toppings, broth, number of pulls). It stays this way | Same | Same |
| Bowl references (2) | **Already saved** in `higgsfield/refs/`: renders of the 3D bowl, free | | |

## Generating the pictures

On 2026-11-20 the 31 pictures were generated: 30 on the first try, plus one re-roll (`boil` came back with a readable sign; the first version is kept as `boil_v1.png`). About 50.8 credits. Originals are in `higgsfield/renders/`, the job ids in `higgsfield/manifest.json`. Review a batch with `node tools/contact-sheet.mjs [id-prefix …]`.

The two films followed the same evening for 56.25 credits (Kling 4.0 between each film's first and last frame, about 5 minutes each). The pull film is 121 frames, the ladle 61, cut at 12 a second by `optimize.mjs` into a desktop set and a portrait set. On phones the pull film is drawn full width above the copy instead of cropped (`data-phone="fit"` in `js/film.js`), because its two hands sit at opposite edges of the frame. The last-bowl film does the same, so the whole bowl stays in view.

The empty bowl in the last film takes `higgsfield/refs/mark.png` as a reference (the looped L, rendered for free by `node tools/mark-ref.mjs`), so the mark on its bottom is the site's own mark.

Prices as quoted by `node higgsfield/generate.mjs` (which spends nothing):

| | Count | Model | Credits |
|---|---|---|---|
| Kitchen and shopfront scenes | 6 | `soul_cinematic` 2k | 0.72 · made (+0.12 re-roll) |
| Food, noodles, bowls, film frames | 25 | `gpt_image_2_6` 2k high | 50.00 · made |
| The pull film, 10 s | 1 | `kling4_0` 1080p | 37.50 · made |
| The ladle film, 5 s | 1 | `kling4_0` 1080p | 18.75 · made |
| v2: rest step, pot and last-bowl frames | 5 | `soul_cinematic` + `gpt_image_2_6` | 8.12 · made |
| v2: the pot film and the last-bowl film, 5 s each | 2 | `kling4_0` 1080p | 37.50 · made |
| **Total** | **40** | | **152.71** |

```
node higgsfield/generate.mjs                 the plan and the price. Spends nothing
node higgsfield/generate.mjs --go            stage 1, then 2, then the films, then the optimiser
node higgsfield/generate.mjs images --go     images only (also: films, or any ids)
node higgsfield/optimize.mjs                 renders → WebP sizes, film frames, assets/img/ready.js
```

Stages run in order because later ones use earlier results: stage 1 needs nothing; stage 2 takes the bowl reference (and, for the films' last frames, the first frame); stage 3 makes each film between its first and last frame. Every shot of the bowl is generated against `higgsfield/refs/bowl.png` or `bowl-top.png`, so the porcelain in the photos is the bowl on the site. If the bowl is redesigned, open `refs.html` and save again.

By hand instead: copy a prompt from `shots.html`, save the result as `higgsfield/renders/<id>.png`, run the optimiser.

## Where things live

| File | What it holds |
|---|---|
| `js/data.js` | The brand as data: pulls, bowls, sides, drinks, locations, steps, the five colours, reasons |
| `js/shots.js` | Look bible and every prompt. Read by the site, the scripts and the shot sheet |
| `js/art.js` | Everything drawn in code: the wordmark strand, the mark, bowls from above, stand-ins, the map |
| `js/pull.js` | The hero: one canvas driven by scroll progress |
| `js/src/bowl3d.src.js` → `js/bowl3d.js` | The 3D bowl (three.js). Rebuild with `node tools/build-3d.mjs` after editing |
| `js/common.js` | Nav, pulled headlines, seams, gauge, page morphs, **the order and both sheets** |
| `js/home.js`, `js/bowl-page.js`, `js/film.js`, `js/media.js` | The pages, the film engine, picture slots |
| `css/longhand.css` | All styles. Palette and type are at the top |
| `tools/fonts.mjs` | Rebuilds the Chinese font subset after a `cn` name changes |
| `tools/check.cjs` | Builds every drawing and checks every shot in Node |
| `tools/contact-sheet.mjs` | A labelled sheet of renders for reviewing a batch |

`npm install` is only needed for `optimize.mjs` (sharp) and for rebuilding the 3D bundle (esbuild, three).

Testing in a background tab: add `?sync` to the URL. It swaps animation frames for timers and turns off smooth scrolling and CSS transitions.

## Invented for the draft: replace before this is real

- Bench names, addresses, phone numbers (555 numbers), hours, seats, queue times, delivery fee, and the map, which is not a real place.
- Every price, the six bowls as written, sides and drinks.
- Numbers in the copy: twelve hours of broth, forty seconds in the pot, twelve seconds to pull, mixing at five, three minutes from ticket to bowl, the free refill, “no freezers”.
- The pull count given to each width. Real benches vary; four to eight pulls for the five traditional widths is simplified so the count can carry the brand.
- The name was checked with one web search on 2026-11-20 (no noodle shop found using it). That is not a trademark search.
