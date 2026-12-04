# Business interiors — plan (2026-12-03; all phases done)

Goal: when you walk into a building, the room fits what the business is — a restaurant has tables, chairs and a kitchen, a
grocery has aisles and coolers, a church has pews — instead of today's empty "shop" box. Built from the map's own business
points, so it works anywhere OpenFreeMap covers. **No real brand colours, logos or lettering** (brand accent colours are
deferred — see "Later" at the bottom).

## 1. Where the business type comes from

| Source | Fields | Use |
|---|---|---|
| OpenMapTiles `poi` layer (already queried by buildings.js `zones()`) | `class`, `subclass`, `name` | the type — primary source, no extra network |
| Land use / height (already on the rec) | `zone`, `h` | fallback when there's no point (today's kinds) |
| Overpass (optional, later) | `cuisine`, `shop=*` detail | flavour only (pizza oven vs. grill); never required |

Plumbing:
- buildings.js `zones()`: keep `[lng, lat, class, subclass, name]` in `POIS` (today it drops subclass and name).
- buildings.js: a `bizIn(rec)` that returns the business points inside (or at the door of) a footprint, using the same test as
  `poiAt`; put them on the walk-in record as `rec.biz = [{cls, sub, name, x, y}]`.
- walk.js `roomKind`: a business point decides first (after Meijer/Walmart and arenas); land use/height stays the fallback.
- Several points in one footprint (strip malls): use the one nearest the door you came in by (or are peeking through).
  Real dividing walls between units are phase 6.

## 2. Types and what's inside

Grouped by layout family — each family is one layout routine; the types in it differ in props and palette.

| Family | Map classes (OMT `class` / `subclass`) | Inside |
|---|---|---|
| **Dining** | restaurant | host stand at the door; 2- and 4-top tables + chairs, booths along walls; kitchen behind a partition at the back (steel counters, range + hood, walk-in door, dish sink); warm palette (wood-look floor, darker walls), pendant lights |
| | fast_food | order counter across the room with registers and blank lit menu panels; kitchen line behind it; small tables + fixed seats; bright tile, troffers |
| | cafe, ice_cream, bakery | glass display case counter, espresso/back counter, few small tables, soft chairs; light palette |
| | bar, pub, beer (bar) | long bar counter along a wall with stools, back bar shelves with bottles (coloured glow, no labels), high-tops; dim warm light |
| **Aisles** | grocery, supermarket, convenience, alcohol_shop, butcher | gondola shelf rows with coloured product blocks, wall coolers with glow at the back, checkout lanes at the front; deli/meat counter for butcher |
| | pharmacy, chemist | short aisles + pharmacy counter at the back |
| | hardware, doityourself | tall steel racking, concrete floor |
| | books, music, electronics, mobile_phone | wall shelving + centre tables / display islands |
| **Showroom** | clothing_store, shoes, department_store, shop (general) | clothing racks, wall shelving, fitting cubicles at the back, cash wrap near the door |
| | jewelry, optician | glass display cases in a U, a few stools |
| | furniture | sofas, tables, lamps arranged as vignettes |
| | florist | buckets of colour on tiered stands, cooler at the back |
| | bicycle | bikes on wall hooks and floor stands, a workbench |
| | car (dealer) | open showroom, one or two of the game's own traffic models on the floor, sales desks along the glass |
| **Service counter** | bank, post, insurance, real_estate, travel_agent | teller / service counter with glass, queue posts, waiting chairs, desks behind |
| | doctors, dentist, clinic, veterinary | reception desk + waiting chairs at the front, corridor with exam-room doors behind a partition |
| | hairdresser, beauty | styling chairs facing a mirror wall, wash basins at the back, waiting bench |
| | laundry, dry_cleaning | rows of washers and stacked dryers, folding tables |
| **Rows** | place_of_worship | pews in two blocks with a centre aisle, raised platform + lectern at the far wall; taller ceiling |
| | cinema, theatre | lobby with concession counter (auditoriums not built) |
| | library | bookshelf stacks, reading tables, circulation desk |
| **Open floor** | fitness_centre, gym, sports_centre | rubber floor, treadmill/bike rows facing a mirror wall, weight racks + benches |
| | childcare, kindergarten | small colourful tables and chairs, cubbies, play mat |
| | community_centre, town_hall, courthouse | lobby counter, folding tables and chairs |
| | hotel, motel, lodging | front desk, sofas + coffee table, luggage cart |
| | car_repair, car_wash | concrete floor, 2-post lifts, tool chests, a car on a lift |
| | office (and buildings over 12 m with no point) | desks with monitors, low partitions, a meeting table |
| (fallback) | anything unknown | today's generic shop room, unchanged |

Existing kinds stay as they are: houses, schools and gyms, arenas, industrial, Meijer/Walmart (stores.js).

## 3. How a room is laid out (shared by every family)

- **Frame**: the front wall is the one with the door you entered by; "depth" runs from it to the back wall. Works on any
  outline: every placement is tested point-in-polygon with clearance from the walls, doors and windows.
- **Zones**: entry (first ~3 m: host stand, cash wrap, queue), main floor, back-of-house (last ~4–6 m, only for families
  that need it, behind a partition wall with a door gap). Small rooms drop zones (no kitchen under ~60 m²).
- **Seeded**: everything picked with `prng(seedOf(r.key))`, so the same building is laid out the same way every visit, on
  every device. No per-building data stored.
- **Consistency rule**: repeated parts match within a building (all chairs the same model and colour, all shelves the same
  colour, one table finish).
- **Partitions**: new wall pieces using the room's wall material and the same quad/uv helpers as `buildRoom`.

## 4. Code shape

- New module `js/enh/interiors.js` (IIFE, `safe`-wrapped, script tag before `boot.js`), `window.INTERIOR`:
  - `type(rec)` → `{fam, type, pal}` from `rec.biz`
  - `look(type, R)` → floor/wall/ceiling material picks (fed into walk.js `roomLook`)
  - `build(g, rec, {HC, p, R, door})` → adds the props and partitions to the room group
  - `blocks(rec, from, to)` → true when a step would walk into a counter, table, shelf or partition (same pattern as
    `RINK.blocks` in walk.js's step test)
- **Prop kit**: low-poly boxes/cylinders, one `InstancedMesh` per prop type per room, materials from walk.js `rmat`-style
  shared caches. A few new canvas textures (dark wood, terrazzo, rubber, stainless) through the existing `itex` cache.
- **Light**: pendants (dining, café), dim warm (bar), troffers (most), high-bay (hardware, gym, auto); all on the existing
  wall switches and the night-light rule.
- Collision: counters, shelves, tables, partitions block; chairs and small props don't (walking through chairs beats
  getting stuck between them).

## 5. Performance budget

- Only the room you're in (or peeking into) exists; it's dropped when you leave — unchanged.
- Props: ≤ ~15 extra draw calls, ≤ ~30k triangles for the biggest room (instancing keeps 100 chairs at one call).
- Build: under ~8 ms; big rooms (supermarket aisles, big restaurants) built over several frames like other sliced jobs.
- Code size: ~20–30 KB for the module; no data files.
- Test the worst cases: a big supermarket that isn't a Meijer, a large restaurant, and downtown Chicago (many points per
  footprint) on Low graphics and on the iPhone.

## 6. Phases

1. **Plumbing + palettes** — keep subclass/name, `rec.biz`, `INTERIOR.type`, per-type floor/wall/ceiling/light. Visible
   right away (a restaurant already feels different from a bank), small change.
2. **Layout engine + prop kit + collision**, with the **Dining** family (restaurant, fast food, café, bar).
3. **Aisles + Showroom** families (grocery, pharmacy, hardware, retail, clothing, dealer).
4. **Service counter** family (bank, medical, salon, laundry, post).
5. **Rows + Open floor** families (worship, library, gym, hotel, auto, childcare, office, civic).
6. **Strip malls**: dividing walls between units, one business per unit, from the business points' positions along the front.

Each phase: check every changed `.js` with `node --check`, bump `?v=`, test at Kendall Marketplace (41.6558,-88.4397) and
downtown Yorkville first, and send before/after screenshots.

## Status

- **Phase 1 done (2026-12-03, local commit):** `js/enh/interiors.js` (type map + looks), buildings.js `ROOFS.bizOf(rec)`,
  walk.js `bizLook` / `roomLook`, new `wains` (wainscot) and `rubber` textures. Checked inside Maciano's Pizza and Sunfield's
  Restaurant at Kendall Marketplace. In buildings over 2500 m² an anchor (grocery, hardware, clothing, furniture, dealer)
  wins over the counters inside it (the Yorkville Jewel-Osco also holds a sushi bar, ice cream and a dry cleaner).

- **Phase 2 done (2026-12-03, local commit):** layout engine, prop kit, collision, ⚙️ A/V → Furnishings, the Dining family.
  Checked in Maciano's Pizza (restaurant: 85 pieces that block, kitchen behind a partition), Chipotle (fast food: a wide,
  shallow room, so booths go under the front windows) and a bar layout tried in the same room. Build 3–10 ms, 12–14 draw
  calls, 6–18k triangles. Not done yet: pendant lights don't light anything (decoration only); kitchens have no doors to
  swing; the bar counter has no gap to walk behind it.

- **Phase 3 done (2026-12-03, local commit):** Aisles + Showroom families. Checked in the Jewel-Osco (7,459 m²: aisle view in
  3D, plan view) and with top-down plans for clothing and the dealer in a 1,701 m² building; every type built offscreen in
  245, 1,298 and 7,459 m² rooms without errors. Budget: 2–6 ms at 1,300 m²; a giant supermarket is 17 ms once at the door and
  ~90k triangles (over the 30k guideline, but only 10 draw calls, which is what costs on the phone). Not checked in 3D yet:
  a dealer's cars under the room's light, the florist, the bike shop.

- **Phase 4 done (2026-12-03, local commit):** Service counter family. Checked in 3D in Midland States Bank (teller counter
  with glass, queue lane) and a salon layout in the barbershop's building (stations with mirrors); clinic and bank checked
  with top-down plans (exam-room corridor following a jagged back wall; desks and vault behind the counter). Fixed on the way,
  for every type: wall pieces stood 0.2 m inside the room's wall (mirrors vanished); wall-piece checks failed in 0.5 m-cell
  rooms; dining tables now spread and capped. Sweep (23 types x 167 / 1,298 / 1,701 / 7,459 m²): no errors, ≤19 ms, ≤18 draw
  calls; triangles ≤38k up to 1,700 m², up to ~90k only in the 7,459 m² building.
  Strip malls: the room takes the business nearest the door — in the barbershop's building that's an attorney (an office,
  phase 5), so the barbershop itself won't show until phase 6 splits units.

- **Phase 5 done (2026-12-03, local commit):** Rows + Open floor families. Seen in 3D (dressed into Maciano's room): a church
  (pews, aisle, platform, cross), an auto repair shop (a car up on a lift, tyre stacks) and a gym (treadmills, bikes, racks).
  Sweep (11 types x 167 / 457 / 1,701 / 7,459 m²): no errors, ≤21 ms, ≤11 draw calls. Big libraries use longer book blocks.
  Not seen in 3D: childcare, hotel lobby, museum, cinema lobby, office.

- **Phase 6 done (2026-12-03, local commit):** strip malls. One unit per business (cuts halfway between them along the
  storefront), one entrance per business on a wall facing the same way as the front, inside its own unit's stretch; empty
  stretches over ~25 m still get a door. Checked at Kendall Marketplace: strips of 7, 8 and 2 businesses all came out with
  one door per unit and the right business in each; walked into Little Caesars (fast food, 6 m wide unit) and Buffalo Wild
  Wings next door (restaurant), out and back in; a dividing wall stops you. Known limits: a big store with an anchor in it
  stays one shop; while you look into a unit through its open door from outside, the rest of that building has no car-layer
  blocker (only the unit's own shell), so a passing car's lights could show through the neighbours' walls for that moment;
  business points the map puts outside the footprint by more than 2.5 m don't count.

## Business classes round Yorkville / Oswego (count 2026-12-03)

832 named map points on a 6 x 9 grid (41.625–41.735, -88.48 – -88.26). Building businesses, most common first:
fast food 76, restaurant 58, place of worship 34, offices ~65 (government 23, insurance 10, lawyer 8, estate agent 5, company 5,
others), hairdresser 25, beauty 15, convenience 18, fuel (gas-station shops) 17, clothes 15, bank 15, dentist 13, café 13,
supermarket 13, kindergarten 9, car repair 9, car parts 8, bar 8 + pub 4, fire station 8, alcohol 7, pharmacy 7 + chemist 4,
ice cream 6, pet 6, clinic 5, DIY 5, post office 5, department store 5, sports centre 4, hotel 4 + motel 2, bakery 4, library 4,
then 1–3 each (florist, shoes, jewellery, optician, dry cleaning, veterinary, cinema, theatre, museum…).
So: **Dining first** (134 + cafés/bars), then **Service counter** (hair/beauty 40, banks, dentists), **Rows** (churches 34),
**Aisles** (convenience/fuel/grocery ~50), **Open floor** (offices).

## 7. Decisions (owner, 2026-12-03)

- Count which business classes actually show up round Yorkville/Oswego first, and build the common ones first.
- Car dealers: yes, the game's own traffic models on the showroom floor.
- Yes, a ⚙️ switch to turn furnishings off (plain rooms) — added with the furniture in phase 2.

## Later (deferred 2026-12-03)

- **Brand accent colours** for chains (a small name → colour table, paint only — never logos, lettering or layouts copied
  from a chain). Deferred by the owner; decide against the "no look-alikes" rule in CLAUDE.md §2 before building.
- Overpass `cuisine` for kitchen flavour (pizza oven, wok station, grill).
- Upper floors.
