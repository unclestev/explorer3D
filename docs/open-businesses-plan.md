# Open for business: rollout plan (2026-12-23; proposed, nothing built)

Owner: "update all restaurants, bars, and pubs to be operational like we did with the ice cream shops and coffee shops … incorporate
this for any business type … realistic interiors with employees … buy items that can be placed in bags or drink holders and placed in
the car … ideally colors for the business would be appropriate for the business, if that is known."

## 1. Where we are

- **Rooms:** all 36 business types already have a furnished room (`interiors.js`, `docs/interiors-plan.md`).
- **Staff, customers and ordering:** only cafés (bakeries count as cafés) and ice cream shops (`shopcore.js`, `shopfit.js`, `shops.js`).
- **What stops the rest from using it:**
  - `shops.js` and `shopfit.js` know two shops, by an "ice cream or not" switch, with one cashier and one maker.
  - You can hold one thing (`HOLD.it`). There are no shopping bags, and it is forgotten on reload.
  - In the car only the first cup holder of a cabin is used, and nothing can stand on a seat.
  - Rooms under 3.6 m wide or 5 m deep get the old café with nobody in it.
- **Colors:** picked at random per building from lists that suit the type. The business's name is known but not used.

## 2. The idea: one engine, a short description per business

Not 36 separate shops. Each type gets a **profile**, and one engine runs them all:

    { flow, layout, staff:[roles], menu, stations, uniform, palette, sounds, lines they say }

Five ways of being served cover everything:

| Flow | How it goes | Used by |
|---|---|---|
| **Counter** | line, order, it's made, pick up | café, ice cream, fast food, pizza, bakery, cinema snacks |
| **Bar** | walk up or take a stool, the bartender serves you there | bars, pubs, restaurant bars, hotel bar |
| **Table** | host seats you, server takes the order, food is brought; or order takeout at the host stand | restaurants, pubs with a kitchen |
| **Shelves** | take things off the shelf, bring them to the till, they are bagged | grocery, gas station, pharmacy, liquor, hardware, clothing, books, florist |
| **Desk** | somebody helps you; often there is nothing to carry | salon, bank, clinic, post office, hotel, repair shop, gym, library |

The person code (walking, sitting, reaching, talking, faces), the line and the path finding stay as they are and are shared.

## 3. Carrying and the car

- **Hands:** one drink or cone in one hand, one bag in the other. Several drinks go in a drink carrier (up to 4).
- **Bags by business:** paper bag, pizza box, takeout bag with boxes, plastic or paper grocery bag, shop bag. The bag shows what's in it on the chip at the left: tap to eat, sip, take out or throw away.
- **In the car:** drinks fill every cup holder the cabin has. Bags, boxes and spare drinks go on the passenger seat (big shopping: the back seat or cargo area). A cabin without a place in reach: on the floor in front of the passenger seat.
  - New `BAGSPOT` table beside `HOLDERS`, measured in each cabin, with a fallback that feels for the seat.
- Eat and drink from the holder or the bag while in the car, by tap or key 3. What you have is saved, so a reload keeps it.
- Still no money.

## 4. Colors

Order of choice, first match wins:

1. **Known chain:** a small table, name → 2 or 3 colors, for the chains found round Yorkville, Oswego and Aurora first. Used on walls, seats, counter, uniforms, cups and bags.
2. **Kind of food or shop, from the name or the map's `cuisine` tag:** pizza, Mexican, Asian, barbecue, diner, steakhouse, Irish pub, sports bar. This also picks the menu and props (pizza oven, wok line, taps).
3. **The type's own lists**, as today.

Colors only. No logos, brand lettering, slogans, real product names or copied layouts (CLAUDE.md section 2). Menus use plain names ("Cheeseburger").
This ends the 2026-12-03 deferral of brand colors, inside and on the wall signs outside (owner 2026-12-23: "lets proceed with phase one and leverage brand colors where known"). Built in phase 1 instead of phase 2: `js/enh/bizcolors.js`.

## 5. Phases

Counts are the 2026-12-03 map count round Yorkville and Oswego. Each phase is finished, checked and shown before the next.

**Phase 1: engine and bags (built 2026-12-23, with the brand colors).** Turn the two-shop code into profiles; café and ice cream become the first two. Add several items per order, bags, drink carrier, all cup holders, the passenger seat, saving, and a small-room layout with one employee.
*Done when:* both shops look and work as now, and you can buy two coffees and a muffin and drive off with them.

**Phase 2: fast food (76) and colors (built 2026-12-23).** Counter with registers, kitchen line you can see (grill, fryer, assembly, drink machine), cashier, cook and bagger; pizza, burger, chicken, Mexican, sandwich and Asian menus; combos. Color table and name / cuisine matching.
*Done when:* six different fast food places at Kendall Marketplace and along Route 34 each look and sell like what they are.

**Phase 3: bars and pubs (12) (built 2026-12-23).** Realistic bar: taps, back bar with bottles and mirror, glass racks, stools you can sit on, TVs, bartender and server, regulars. Darts stay.
*Done when:* you can sit down, order, be served and finish it at the bar, and order food to go.

**Phase 4: restaurants (58) (built 2026-12-23).** Host, servers and cooks; be seated, order, eat; or takeout at the host stand. Looks by kind: diner, pizza, Mexican, Asian, steakhouse, family.
*Done when:* both ways work in a strip-mall unit and in a big stand-alone restaurant. **Your main request is complete here.**

**Phase 5: buying off the shelves (about 100).** Gas station shops and convenience stores first (coffee, fountain drinks, snacks), then grocery, liquor, pharmacy, hardware, clothing, books, florist and the rest; last the Meijer and Walmart stores, which have their own room code (`stores.js`).
*Done when:* pick up goods, a cashier rings them up and bags them.
*In three parts:* 1. gas stations and convenience stores (built 2026-12-23); 2. the other stores (built 2026-12-23; cosmetics shops followed in phase 7); 3. Meijer and Walmart (built 2026-12-23).

**Phase 6: service businesses (about 150, offices included).** Salon and barber (a haircut that changes your player's hair), bank, clinic, post office, laundry, repair shop, offices: staff at work and somebody who helps you.
*Built 2026-12-23* (js/enh/servicelife.js), with nail salons, massage, tattoo studios, insurance and real estate agents, dentists, vets and dry cleaners as well.

**Phase 7: everything else.** Churches (34), gyms, hotels, library, cinema (snack counter), childcare, civic: the right people doing the right things. Then a sweep of all 36 types at small, normal and large sizes.
*Built 2026-12-23*, with police and fire stations, museums, car dealers and cosmetics shops as well. Left as they were: the car wash, bowling alley and schools (they have their own code) and the golf pro shop (you check in there, but nobody stands at the desk). No children in the childcare rooms: the person model scaled down looks like a small adult.

## 6. Limits to hold

- People are the main cost: posing one takes 1 to 2 ms, making one about 20 ms. Keep the present rule of 3 or 4 poses a frame, one new person at a time. Staff and customers together: about 4 on Battery, 7 on Balanced and Quality, 10 when People is set to the top in Custom (now 4 / 6 / 8). Staff come first; customers fill what is left.
- Still about a dozen draws for a fitted-out room. Only the room you are in exists.
- Must run on the present PC (Intel UHD 620) and the iPhone 16 Pro; measured at the end of every phase.
- People never trap the player. Everybody goes through `CROWD.make`.

## 7. How each phase is checked

- Automated tests: every menu item can be ordered, made, named and carried; every profile has staff, stations and a palette; lines and paths; saving.
- Every type built offscreen at several room sizes (`tools/room-view.html`), then walked through in the game.
- Bags and cups looked at in every cabin.
- `tools/check.sh`, `?v=` numbers, README and changelog. Pushed only on the owner's word.

## 8. Assumed unless the owner says otherwise

1. No money yet.
2. Brand colors inside and on the outside signs; no logos or brand lettering (decided 2026-12-23).
3. Alcohol is drunk at the bar and never goes in a cup holder. Sealed bottles from a shop stay in the bag, unopened.
4. Food and drink have no effect on driving or health.
5. Drive-through windows are not in this plan. They would be a good follow-up to phase 2.

## 9. Files

- `shopcore.js`: profiles, menus, recipes, orders, bag rules (no 3D, tested).
- `shopfit.js`: split; the shared pieces stay, layouts move to one file per flow.
- `shops.js`: split; people and flows in one, carrying and the car in a new `carry.js`.
- New `bizcolors.js`: chain and cuisine colors.
- `interiors.js`: `dining()`, `aisles()`, `showroom()`, `services()` and `rowsAndOpen()` ask for a profile first and keep today's layout as the fallback.
- Work happens on its own branch and worktree: `main` has unfinished road and parking edits in it (2026-12-23).
