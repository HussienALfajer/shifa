# @shifa/map

A branch on a map (slice A-11a-03): MapLibre GL on the tiles of `GET /public/map/tiles/{z}/{x}/{y}` (`docs/process/map-tiles.md`), so no map company learns who looked for which clinic. Used by `apps/booking-web` (read only) and `packages/web-shell` (the owner moves the pin).

- `openMap(options)` starts a map in an element; import this package with `import()` when the person asks for the map, never at the top of a page (MapLibre is about 420 KB compressed with its worker).
- `src/style.ts` is the whole style: a few layers over the Protomaps schema of our extract, colours read from the design tokens, Arabic names first. No glyph or sprite is fetched: MapLibre draws the letters with the page's own font and shapes Arabic itself.
- `workerUrl` comes from the app, because each bundler names the worker file its own way.
- The credit «© OpenStreetMap» is the caller's (`MapBox` of `@shifa/ui`); a map without it breaks the data's licence.
- `mapsLink()` (from `@shifa/map/points`, which does not load MapLibre) is «الاتجاهات»: the phone's map app.
