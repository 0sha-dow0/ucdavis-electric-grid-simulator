# UC Davis Campus Electric Grid Simulator

Interactive React + Leaflet simulator of the UC Davis 12kV campus electric
distribution grid. Built for ABT 212, Spring Quarter 2026.

Real GPS feeder traces from `UCD_Distribution_System.kmz` (campus GIS).
Real building locations from the UC Davis Building Footprints GeoJSON.

## Quick start

```bash
npm install
npm start
```

The app opens at <http://localhost:3000>.

That's it. No environment variables, no API keys, no backend.

## Deploy to GitHub Pages

The repo is already wired up to deploy at:
<https://0sha-dow0.github.io/ucdavis-electric-grid-simulator>

To publish a new build:

```bash
# 1. Push your code changes to GitHub normally
git add .
git commit -m "your changes"
git push

# 2. Build + deploy the live site
npm run deploy
```

That single `npm run deploy` command does this for you:
- Runs `npm run build` (creates the optimized `build/` folder)
- Pushes the `build/` folder to a separate `gh-pages` branch on GitHub
- GitHub Pages automatically serves whatever is on the `gh-pages` branch

After ~30 seconds, your changes are live at the URL above.

**First-time setup (only do this once):**
1. Push the code to <https://github.com/0sha-dow0/ucdavis-electric-grid-simulator>
2. Run `npm install` (this installs the `gh-pages` package that does the deploy)
3. Run `npm run deploy` once — this creates the `gh-pages` branch
4. On GitHub, go to the repo → Settings → Pages → Source → "Deploy from a branch" → branch `gh-pages` / `/ (root)` → Save
5. Wait 30-60 seconds, then visit the URL

After that, just `npm run deploy` whenever you want to update the live site.

**Why this works for the images and GIF:** the build uses `process.env.PUBLIC_URL`
to prefix all asset paths with `/ucdavis-electric-grid-simulator/` automatically,
so images load correctly under the GitHub Pages subpath. In local development
(`npm start`), `PUBLIC_URL` is empty and paths work normally.

## What you can do in the simulator

- **Toggle the Main Breaker / Solar** — see feeders go dark, watch flow stop
- **Click any switch** (green/red circles on feeders) — opens the section downstream
- **Close a tie switch** (orange circle) after opening a sectionalizer — backfeed!
- **Drag the ⚡ button** onto any feeder line — simulates a fault, auto-trips after 1.5s
- **Click camera badges** (📷 gold-bordered) — opens photo carousel for that landmark

## Build for production

```bash
npm run build
```

Outputs static files to `build/`. Drop those on any static host (Netlify,
GitHub Pages, S3, etc.) — no server needed.

## Project structure

```
ucdavis-grid/
├── package.json
├── public/
│   ├── index.html
│   ├── manifest.json
│   └── photos/             ← bundled default photos go here (optional)
└── src/
    ├── index.js            ← entry point
    ├── index.css           ← root reset
    ├── App.js              ← main simulator (REAL feeder GPS data)
    ├── App.css             ← simulator styling
    ├── config/
    │   ├── clickableAreas.js   ← 11 photo-carousel landmarks
    │   └── featureFlags.js     ← READ_ONLY toggle (default: true)
    ├── lib/
    │   ├── photoStore.js       ← IndexedDB wrapper
    │   └── imageResizer.js     ← canvas-based image shrink
    ├── hooks/
    │   └── useAreaPhotos.js    ← merges bundled + user photos
    └── components/
        ├── ClickableAreaBadges.jsx + .css
        ├── PhotoCarouselModal.jsx + .css
        └── PhotoUploadDialog.jsx + .css
```

## Photo carousel feature

**Read-only mode (default):** The app ships with `READ_ONLY = true` in
`src/config/featureFlags.js`. In this mode:
- Camera badges (📷) only appear over landmarks that have **bundled** photos
- The carousel is purely a viewer — no upload button, no edit/delete
- No IndexedDB access at all (users can't upload, can't see prior uploads)

This is the intended public-facing mode: only photos you ship with the app
can be viewed; visitors can't add anything.

**Editable mode:** Set `READ_ONLY = false` in `featureFlags.js` to enable
the upload workflow:
- All 11 camera badges appear (even over empty areas)
- "+ Add Photo" button shown
- Per-thumbnail edit/delete affordances shown
- Photos uploaded via the UI are stored locally in the browser's IndexedDB
  (per-device, per-browser — uploads don't sync between devices)

To ship default photos with the app (regardless of mode), drop image files
into `public/photos/<area_id>/` and list them in the area's `bundledPhotos`
array in `src/config/clickableAreas.js`.

Keyboard shortcuts inside the carousel:
- `←` `→` previous / next
- `Esc` close (or exit fullscreen)
- Click main image — fullscreen view

## Adding more clickable landmarks

Append to `CLICKABLE_AREAS` in `src/config/clickableAreas.js`. A camera
badge appears at that location automatically — no other code changes needed.

## Data sources

- **Feeder paths**: `UCD_Distribution_System.kmz` from UC Davis Utilities
  (8 feeders, 7 represented here, 140 real GPS points)
- **Building locations**: UC Davis Building Footprints GeoJSON (centroids)
- **Topology reference**: 2026 Campus Single-Line Diagram (TWP)

## Known limitations

- HEIC photo uploads work only on browsers that support HEIC natively
  (newer Safari). Most users should export as JPEG first.
- Photos are stored per-device; uploads on one machine don't sync to
  another. This is intentional — no backend.
- Some south-campus and west-campus buildings (ARC, Student Health,
  Orchard Park, Segundo) aren't in the simulator because their feeders
  weren't in the KMZ we received.

## Tech stack

- React 18
- react-leaflet 4 + Leaflet 1.9
- idb-keyval 6 (tiny IndexedDB wrapper, ~600 bytes)
- Plain CSS (no Tailwind, no CSS modules, no styled-components)

## License

Educational use, ABT 212 group project (UC Davis, Spring 2026).
