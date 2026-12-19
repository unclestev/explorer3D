# Explorer 3D — Yorkville Driver

Drive over a real, live map (OpenFreeMap / OpenStreetMap) anywhere on Earth, starting around Yorkville, Illinois. Plain static site: no build step, no npm. Play it on GitHub Pages: https://unclestev.github.io/explorer3D/

Working on the code (people or Claude Code): read `CLAUDE.md` first. Project history: `docs/claude-notes/`.

## Files
- `index.html` — page markup; loads everything below in order
- `manifest.webmanifest`, `favicon.ico`, `icons/` — app name and icons (Yorkville Foxes logo) for the home-screen app and browser tab
- `css/style.css` — HUD, controls and overlay styles
- `js/errors.js` — on-screen error overlay (phones have no console)
- `js/update.js` — picks up new versions without reinstalling the home-screen app (compares the `?v=` numbers in a fresh index.html)
- `js/lib/GLTFLoader.js` — three.js r128 model loader (vendored; MapLibre and three.js themselves come from CDNs)
- `js/game.js` — map, player vehicles (`CARS`: Explorer ST, Explorer XLT, F-150 Raptor R, Navigator, 2019 Navigator, Aviator, Expedition, Javelin AMX, 70's Muscle Car, Model Y, Model X, Time Machine, tractor, snow plow, snowmobile, boat, hang glider), physics and steering, camera, compass, pedals, trees, graphics levels, road data, Overpass queue, building hides (`applyHides`), and putting map images back if the map loses them
- `img/explorer-rear.webp` — cut-out photo of the Explorer ST used as the car body (`?car=3d` in the address shows the 3D model instead); `img/explorer-top.webp` is a spare, more top-down view
- `models/` — 3D model cars: `expedition.glb` (2025 Ford Expedition, `tools/make-expedition.py`), `snowplow.glb` (`tools/make-snowplow.py`), `javelin-amx-v3.glb` (the AMC Javelin AMX, made by `tools/make-javelin.py` from the owner's photos), `muscle-70s.glb` (the 70's Muscle Car, `tools/make-muscle70.py`), and `model-y.glb`, the player Tesla Model Y. That file is "2021 Tesla Model Y" by tonielpro520 on Sketchfab, licensed under CC BY 4.0, modified (badges removed, normals rebuilt; paint kept at full detail, white mirror caps baked in, wheel-cap logos and tyre lettering removed) by `tools/prep-model-y-sketchfab.py` (v2). The original Sketchfab download is not in the repo. Rerun with headless Blender 4.2: `blender -b --python tools/prep-model-y-sketchfab.py -- /path/to/2021_tesla_model_y.glb models/model-y.glb`, then bump the model's `?v=` in `CARS` in `js/game.js`. `tools/fix-model-y-mirrors.py` is already applied in this file and refuses to run again. `tools/make-model-y.py` is the older generator (numpy and scipy) and no longer produces the shipped file. Preview stills: `tools/render-model-y-sketchfab.py`
- `tools/photos/` — the owner's Model Y photos (rear, left side — mirrored for the right — and front; licence plates blanked, background greyed out), with each photo's car outline and fitted camera in `model-y-photos.json`. They belong to the older generator: `tools/fit-model-y-photo.py` re-fits a camera after `tools/make-model-y.py` changes the body. The shipped `model-y.glb` does not use them
- `js/enh/` — optional enhancements; each file is independent and wrapped so a failure can't stop the game
  - `core.js` — shared helpers (`window.YD`), must load first
  - `controls.js` — every action and its default key / wheel / controller binding (`window.CTRL`); all input goes through here
  - `controls-view.js` — the Controls screen (⚙️ → Driving → Controls, or /): which keys, G29 and controller buttons do what
  - `roads.js` — lane markings, bridges, rivers
  - `signs.js` — street signs, stop signs, traffic lights, rail crossings, speed limits
  - `nav.js` — route navigation to a 🔍 search result and the breadcrumb trail (hidden by default)
  - `atmos.js` — real time of day and live weather
  - `sky.js` — the real sky over the car: sun, moon with its phase, planets and the naked-eye stars (data/stars.json, Yale Bright Star Catalogue), worked out on the device; dimmed by twilight, moonlight, town lights and cloud
  - `textures.js` — code-drawn ground textures and building colours
  - `teleport.js` — ⚡ teleport from the 🔍 search: lands in front of an address, or somewhere interesting inside a town or region
  - `satellite.js` — ⚙️ Satellite view (Esri World Imagery under the roads; off by default)
  - `credits.js` — map credits behind the small ⓘ button, plus the Model Y's Sketchfab / CC BY 4.0 credit
  - `towers.js` — the Oswego, Yorkville and Sugar Grove water towers from the owner's photos, with night beacons
  - `search.js` — 🔍 destination search (address or place name)
  - `autopilot.js` — AUTO: drives the active route
  - `vehicles.js` — original low-poly traffic designs (luxury SUV, full-size SUV, off-road pickup, 1970s muscle coupe), wheels that spin and steer; the nearest few traffic cars use the real Expedition / Model Y / Javelin / muscle-car models
  - `teslaparts.js` — the two Teslas' opening doors (the Model X's falcon wings too), front and rear trunks, charge port and light show, worked from the phone's Tesla app
  - `sound.js`, `engine-worklet.js` — synthesized engine sounds per car (the Model Y's motor whine, regen and pedestrian-warning hum too)
  - `cockpit.js` — the cockpit view: each car's interior (the Model X: the cabin from its own licensed model, shipped encrypted, see `tools/pack-model.js`; the Model Y: centre screen instead of gauges, glass roof, ⚙️ seat colour)
  - `traffic.js` — AI cars on the real road network (lanes on the correct side, one-ways, curves, yielding, stop signs, red lights); `OCC` depth-only building blockers hide what's behind buildings
  - `settings.js` — ⚙️ panel (tabs: Vehicle · Driving · View · Map · A/V · Places) and pinch-to-zoom
  - `progress.js` — play time, miles, safe-driver score, streets and landmarks, the 🏆 panel
  - `challenges.js` — time trials and glider challenges (only when started from 🏆)
  - `police.js` — police chases (only when Police patrols is switched on in 🏆)
  - `airports.js` — airports drawn from the map's own aeroway data at any airport: each runway at its real length (tile pieces put back together, longest extent remembered) and a width by length class, FAA-style markings (numbers with L / R / C, dashed centreline, edge lines, threshold bars and aiming-point bars on runways of 1,500 m and up), taxiways with a yellow centreline, concrete aprons, a mowed strip for grass runways; widths, surfaces and lit flags and grass strips the tiles lack come from OpenStreetMap (Overpass, best effort, cached); at night edge, threshold, taxiway lights and a rotating beacon
  - `interiors.js` — what a business's room looks like inside (restaurant, fast food, café, bar, grocery, bank, salon, gym, church…), from the map's business points in the building: floor, walls, ceiling and ceiling height, and furniture laid out from the door you came in by (restaurants, fast food, cafés and bars: tables, booths, order counters, kitchens; supermarkets, gas-station shops, pharmacies, hardware and book shops: aisles, coolers, checkouts; clothing, jewellery, furniture, florist and bike shops, car dealers with cars on the floor; banks, post offices, clinics with exam rooms, salons, laundromats; churches, libraries, gyms, childcare, hotels, auto repair, offices, museums); a strip of shops is cut into one unit per business, each with its own door; ⚙️ A/V → Furnishings turns it off. Plan: docs/interiors-plan.md
  - `walk.js` — 🚶 get out of the car and walk/run as a person; the car stays parked, 🚗 gets back in. Walk into buildings (first-person rooms, light switches, school gym), swim in water, skate on ice
  - `look.js` — drag one finger on the map to look around (orbit / tilt) in every mode; tap the compass to look ahead again
  - `buildings.js` — nearby buildings redrawn one by one (walls with siding / brick / block textures, so they sit right on slopes), roof caps, pitched and winged roofs on houses, doors, garages with driveway pads, porch and garage lights, houses vs shops from land use, rooftop units on stores/offices
  - `bldcap.js` — building draw distance: the map's 3D buildings are skipped in map tiles farther than 1.5 / 2.5 / 4 km (Low / Medium / High graphics)
  - `drivesurf.js` — concrete or asphalt driveways read from the satellite photo along mapped driveways (⚙️ Map → Driveway colours from photos, on by default)
  - `garage.js` — garage doors open and close with the opener (K, 🏠, the visor remote, the phone, or by voice)
  - `signals.js` — turn signals and hazards: G29 paddles, `[` `]` `\` keys, ◀ ⚠ ▶ on screen; each car's own tick-tock (Ford, Lincoln, Tesla, 1970s flasher, tractor), self-cancel, lamps on the car and arrows in every cockpit
  - `revlights.js` — reverse lights: white lamps at each car's own reversing lamps (models: measured spots; photo cars: on the photo) while in reverse with the car on, and a light pool on the ground behind after dark
  - `music.js` — car music: tap the centre screen in cockpit view (or press M), type a song or artist, and the car plays Apple's free 30-second preview (iTunes Search API, no key; explicit songs left out); 📁 My music plays whole songs from your device; what's playing shows on the centre screen
  - `tube.js` — YouTube on the centre screen: Music → ▶ Video, paste a YouTube link; it plays in YouTube's embedded player laid over the screen in cockpit view (pauses while the car is moving)
  - `ffb.js` — wheel motor: on autopilot a Logitech G29 / G27 turns by itself (WebHID, ⚙️ Wheel → "Wheel motor" once); hold it away to take over
  - `carmenu.js` — the Garage: the 🚘 button (or 2, ⚙️ Vehicle, voice) opens a page of vehicle pictures grouped by brand, with the last three driven on top; works with keys, touch, a controller or the wheel's D-pad. Pictures: `img/garage/`
  - `delorean.js` — the Time Machine's lamps, gull-wing doors (7 or 🚪; only when stopped), flux bands, time circuits (8 or ⏱; flash, thunder and fire trails at 88 mph) and their synthesized sounds (model: tools/make-delorean.py)
  - `plow.js` — the snow plow's amber light bar flashes while its engine runs (model: tools/make-snowplow.py)
  - `sled.js` — the snowmobile: offered in ⚙️ Vehicle only while it snows or snow lies on the ground; its model (built in code), skis that steer, a turning track, leaning into turns and a rooster tail of snow (driving: game.js + feel.js snow surfaces; cockpit: cockpit.js `sled`; engine: sound.js `sled`)
  - `portals.js` — other experiences: walking in through an outdoor water park's open gate (waterparks.js) opens jjcodesnow's Splash Bay water park full screen on top of the game, which pauses until you tap Leave (back just outside the gate); no button; ⚙️ Places → Other experiences turns it off
  - `waterparks.js` — outdoor water parks anywhere, from OpenStreetMap: the park's mapped fences, walls and gates with only one open entrance gate — the one beside the ticket building by the parking lot; the rest are shut (or a chain-link fence along its outline with a gate facing the main parking lot, or a gate cut into mapped fences that have none), solid on foot and to a car with Realistic driving; every water slide as a raised flume at a height from its map layer, with posts, towers and canopies; indoor water parks are left out
  - `gasstation.js` — gas pump canopies (the mapped ones where OSM has them) and EV chargers, Tesla told apart from others.
- `js/enh/dslights.js` — Delta Sonic's blue-lit trees and bushes round the whole lot and along the road in front.
- `js/enh/washfx.js` — road dirt on the car, the self-serve bay's pressure wand, foam and water on screen in a tunnel, spinning brushes.
- `js/enh/carwash.js` — drive-through car wash tunnels from OSM `amenity=car_wash`: guides the car into the lane and pulls it through (K / 🧼).
  - `indoorcam.js` — first person while walls would block the chase camera: the seat view in a vehicle inside a building or garage, your own eyes on foot with a building right behind you; back to chase ~1.2 s after it's clear
  - `snowcover.js` — snow settles on the ground and roads while it snows and melts after; with ⚙️ Weather on Real, the real snow depth where you are (Open-Meteo) lies on the ground too; the snow plow clears a lane
  - `snowmen.js` — once the snow is deeper than 3 in, snowmen stand in about one front yard in four near the car
  - `park.js` — Park Assist in the Explorer and the Expedition: tap the wheel's PS button (or 0, or Ⓟ) to scan, hold it to self-park centred in a painted stall (parking.js stalls); the centre screen shows the Perpendicular Park steps, ending with the chequered flag and the finish chime
  - `stores.js` — Meijer stores (found from the map tiles, OpenStreetMap or the place search; say "this is Meijer" to mark one): a way in through automatic glass doors (they slide open as you come up) on the parking-lot side even when the map gives the building none, and inside a high dropped ceiling with rows of parabolic-louvre troffer lights. A big overhead garage door (loading door) sits left of the entrance: open it with the garage opener (K, the 🏠 button, your phone) and drive in.
  - `traughber.js` — Traughber Junior High built to the owner's aerial photo: the traced wings are fitted onto the school's real footprint at run time, then drawn in tan-orange brick under dark flat roofs (the map's own copy is hidden; nothing changes if the plan does not fit)
  - `schools.js` — every school gets desks, lockers and a gym (inside its own walls if it has no gym building), double doors from the gym into the halls, and MAIN ENTRANCE / GYM ENTRANCE signs
  - `golf.js` — golf courses read from OpenStreetMap when you come near one: fairways, greens, tees, bunkers, water, cart paths and flags (nothing stored per course)
  - `golfplay.js` — the golf shot: clubs, aim, power meter, ball flight, lies and the golf cart
  - `golfround.js` — checking in at the pro shop and playing 9 or 18 holes with a scorecard
  - `golfrange.js` — driving range games (target rings, closest to the flag, long drive) at mapped ranges
  - `golfshop.js` — the pro shop's rooms: the building's walk-in record becomes a golf pro shop with a check-in desk, club bags, shirts and a putting mat
  - `sports.js` — golf, basketball, hockey and darts results for the 🏆 Stats tab
  - `fields.js` — football, soccer, baseball / softball fields and basketball hoops wherever OpenStreetMap maps them
  - `homes.js` — photo-matched houses (315 and 317 Prairieview Dr, Oswego, from the owner's photos): finds the building by its map address tag, else by the Census geocoder point on the west side of the street, and gives it its own brick / siding, roof colour, garage doors, entry, shrubs and driveway colour; asked for by buildings.js
  - `parking.js` — parking lots: the map tiles have none, so surface lots near the car come from OpenStreetMap (Overpass) and are drawn as asphalt with painted stalls and a curb line; the tyres feel them too
  - `phone.js` — an in-game phone (📱 in the top-right bar, T, or say "open my phone"): Maps (with autopilot), Spotify (paste a link), YouTube Music (keeps playing in the background), Music, YouTube, Camera and Photos (on this device), Weather, Clock, Calculator, Notes, FordPass (your car pictured; lock, unlock, remote start, horn & lights, headlights, sunroof, wipers, hazards, switch cars), Voice, Settings, Controls. Pretend only: it can't call, text or connect to a real phone.
  - `voice.js` — voice commands: press ≡ (Options) on the G29 or V, say a command (start the car, hazards on, open the sunroof, play a song, navigate to …, what's my speed…), and the car does it and answers out loud (browser speech recognition and synthesis; Chrome / Edge)
  - `wheel.js` — the G29 / steering wheel: pedals learned in ⚙️, shifter, paddles, start button; the D-pad turns the camera (up / down look higher / lower, left / right look round); R2 switches the wipers on / off
  - `ignition.js` — engine start / stop: the G29's red-dial Enter button (or one set in ⚙️), the I key or ⏻; starter crank, catch and idle in the engine sound, gas off while stopped
  - `savepos.js` — remembers where you are (`ydPos`) so the game reopens there
  - `quality.js` — ⚙️ Graphics (Auto / Low / Medium / High), Realistic driving switch, `?fps=1` frame meter (entry-level graphics chips start on Low with 3D terrain off)
  - `cull.js` — cuts draw calls: hides the map layers of idle GeoJSON data sources (nothing in them, or nothing within 400 m), drops far map tiles on Low/Medium, hides the redundant background; `ydCull=0` turns it off
  - `feel.js` — driving feel: surface grip, drag and bumps, solid trees / traffic, impact sounds
  - `roadside.js` — sidewalks, curbs, poles and street lights near the car; ⚙️ Asphalt roads
  - `parktrees.js` — right-of-way trees between curb and sidewalk on residential streets (clear of corners, driveways, lamps), bare branches in winter, and front-yard evergreens
  - `holiday.js` — Christmas lights from Thanksgiving to January 15 (roofs, windows, garages, porches, wrapped trees) and yard uplights all year; ⚙️ View → Holiday lights
  - `roadlabels.js` — hides road-name labels and route shields (performance; `ydRoadLabels=1` brings them back)
  - `smooth.js` — rounds off the corners of road curves (roads draw from the `roads-smooth` source)
  - `lakes.js` — rounds off the corners of lake, pond and river outlines (water draws from the `water-smooth` source; off with `ydLakes=0`)
  - `glidelod.js` — while hang gliding: satellite on, 3D detail added back in steps as you come down
  - `jet.js` — the F/A-18 (✈️ or key 1): its own mode; flight model, chase view and HUD view, G29 / controller / keyboard / touch flying. Model `models/f18.glb` ("F18" by manilov.ap, CC BY 4.0, prepared by `tools/make-f18.py`)
  - `jetsound.js` — the F/A-18's synthesized sounds: engines, afterburner, APU start, wind, gear, touchdown, cockpit warnings
  - `ice.js` — water freezes at 32 °F or below (from the real weather) so you can skate on it
  - `playkit.js`, `hoops.js`, `darts.js` — games indoors on foot: shoot baskets in school gyms (ball cart, 2s and 3s on the scoreboard), darts in bars (501, 301, Cricket, Around the clock, Count-up)
  - `bowling.js`, `bowlingcore.js` — bowling alleys: lanes in any business mapped as one (real lane count where known), ten-pin scoring for 1-4 players, an animated bowler, a TV over each pair (YouTube on yours), rooftop signs, cosmic bowling, and walled off inside shared buildings; `node tools/test-bowling.js` checks the scoring, pin physics and lane fitting
  - `rink.js` — ice arenas get a hockey rink inside, with a puck and nets
  - `names.js` — business names (shops, restaurants, fuel…) on signs over nearby buildings' roofs; ⚙️ View → Business names
  - `boot.js` — starts the modules; must load last

When a JS or CSS file changes, bump the `?v=` number on its tag in `index.html` so phones don't keep an old cached copy.

## Running it and testing switches
- Run locally: `python3 -m http.server 8000` in this folder, then open http://localhost:8000/. Before committing: `bash tools/check.sh`.
- `?hour=21.5` fixes the clock; `?wx=63` fixes the weather (WMO code: 63 rain, 73 snow, 45 fog, 95 storm, 66 freezing rain); `?temp=20` fixes the temperature (°F); `?fps=1` shows a frame meter; `?hide=buildings,roofs,trees,…` hides parts for cost testing. More in `CLAUDE.md` §4.
