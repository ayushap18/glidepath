# Hosting Glidepath

## GitHub Pages

[Play Glidepath](https://ayushap18.github.io/glidepath/). GitHub Pages serves the standalone build from `main` → `/docs`. The flight deck, daily rotation, practice demo and browser-local scores work without a server. Airport changes apply to the current browser only.

To publish a change, run `npm run release` and `npm test`, then commit the updated standalone HTML and `docs/index.html` together with the source. Pushing to `main` updates the site. Keep `docs/.nojekyll` so GitHub serves the game unchanged.

## Connected server

Use one Node process and a persistent disk. Run through an HTTPS reverse proxy, set `PUBLIC_ORIGIN` to the exact browser origin without a trailing slash and supply a random secret `ADMIN_KEY` of at least 16 characters via the host's secret manager. Set `HOST=0.0.0.0` only for an intended shared deployment. Default port is 4273. Protect the origin, enforce request limits and enable TLS before giving out the link. The owner enters the key in **Airport desk**. The browser holds it only in memory.

A Dockerfile is included. Set `ADMIN_KEY` and `PUBLIC_ORIGIN` in your environment before running this example. It leaves the container behind a local reverse proxy.

```sh
docker build -t glidepath .
docker run --name glidepath --restart unless-stopped -p 127.0.0.1:4273:4273 -e ADMIN_KEY -e PUBLIC_ORIGIN -v glidepath-data:/app/.data glidepath
```

For a Worker build, `npm run build` writes `dist/server/index.js` and a new `dist/offline/Glidepath.html`. Bind D1 as DB, apply the SQL files in `drizzle/` in numeric order and set ADMIN_KEY. The hosted Sites adapter trusts identity headers from its trusted ingress only. For direct Worker hosting set HOSTED to false in `scripts/build.mjs`, rebuild, and use browser cookies. Do not trust identity headers supplied by anonymous clients.

## Ranking model and limits

Each connected flight gets a server ticket. A 30 Hz fixed-step simulation runs in the client and server. The server replays the sequence of control bitmasks, ignores any proposed score and rejects incomplete, duplicate, implausibly fast, wrong-owner or expired submissions. Sessions expire after 15 minutes, including pauses. A personal best is retained per pilot per contest, and earlier scores win ties. The top 100 refresh every 15 seconds while open. Use Settings to set your display name before a ranked flight. The shared board shows callsigns and landing stats. A new best updates the name.

This provides a casual leaderboard. A valid replay can be automated. Anonymous IDs can be reset by clearing cookies. A competitive tournament would need stronger identity, bot detection and moderation. Server-side rate limiting is basic and requires host-level protection for high traffic. No live air traffic, certified procedures or real weather feeds are included.

## Where to change the game

- `src/flight.js` holds the dynamics, fixed-step replay, scoring and airport catalogue.
- `src/airframe.js` builds the twin jet. `src/airport.js` generates the scenery. `src/renderer.js` and `src/shaders.js` handle WebGL 2 drawing, lighting and cameras.
- `src/scene.js` provides shared canvas helpers and the fallback renderer. `src/nav.js` draws the moving map, approach plate and descent profile.
- `src/deck.js` draws the dashboard and manages the 3D viewer. `src/displays.js` paints the navigation, attitude and control panels. `src/instruments.js` handles cockpit layout and touch input.
- `src/ui.js` and `src/cockpit.js` handle daily play, input, owner tools and results.
- `server/api.js` provides the shared endpoints. `server/local.mjs` and `server/sqlite.js` provide the local runtime.
- `test/glidepath.test.mjs` exercises flights, edge conditions, leaderboard isolation, authentication and scheduling.

## Data and credits

Airport centres, chart elevations and selected runway dimensions use the [OurAirports public dataset](https://ourairports.com/data/) for [Mumbai](https://ourairports.com/airports/VABB/runways.html), [Delhi](https://ourairports.com/airports/VIDP/runways.html), [Kochi](https://ourairports.com/airports/VOCI/runways.html), [Bengaluru](https://ourairports.com/airports/VOBL/runways.html), [Goa](https://ourairports.com/airports/VOGO/runways.html), [Chennai](https://ourairports.com/airports/VOMM/runways.html) and [Hyderabad](https://ourairports.com/airports/VOHS/runways.html), consulted 23 December 2026. Game headings are rounded from runway labels. Thresholds, terrain, city geometry, heights and winds are illustrative. Each game runway is centred on the airport reference point.

Optional map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The online toggle requests only visible tiles from the browser. Follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and use a dedicated provider for heavy traffic. No tiles are bundled. The hero image, sky and urban textures are original generated artwork. Lucide, Geist and Geist Mono licenses are in `public/` and embedded in the HTML.

## Competition on v2

For an existing D1 deployment with results and attempts, apply `drizzle/0002_competition.sql` before deploying the updated worker. The local Node server applies the migration on startup. It adds tables for sampled ghosts and short-lived presence without rewriting scores. The standalone HTML has local result cards but needs the connected app for multiplayer.

**Compete** links point to the current host. Loopback links are useful for testing in another browser on the same computer. Share links across devices only from a shared server. Each ghost represents a verified daily best recorded after this update. Invitations follow improvements until the IST daily reset or an airport replacement. Race outcomes compare the pilot's verified score to the ghost loaded at launch. Practice ghosts are unranked.

Weekly championships begin Monday IST. Monthly championships begin on the first day of the calendar month. Both add one current-rules best per pilot per IST day, excluding replaced challenges. The country filter shows today's standings by the country on the best flight. Live activity uses simulator airport codes and expires after 45 seconds. The map uses [Natural Earth land polygons](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
