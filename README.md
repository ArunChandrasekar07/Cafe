# Kaapi Atelier

Scroll-driven 3D café site. Three.js + Lenis + Vite. Procedural glass-cup pour story, then four hero models (coffee maker, takeaway cup, mint-tea tray, black-gold reserve cup), each optimised to ~0.5 MB (meshopt + WebP textures).

## Run
```
npm install
npm run dev      # http://localhost:5173
npm run build    # outputs dist/
```

## Customise
- WhatsApp number for reservations: `WHATSAPP` at the top of `src/main.js`
- Chapter copy, colours and models: the `CH` array in `src/main.js`
- Menu items and prices: the `MENU` object in `src/main.js`
- Replace a model: drop a `.glb` into `public/models/` and change `file` in `CH`
- Better reflections: swap `RoomEnvironment` for a Poly Haven HDRI via `RGBELoader`

## Deploy
- Vercel: import this repo, framework Vite, deploy.
- GitHub Pages: Settings > Pages > Source: GitHub Actions. The workflow in `.github/workflows` builds on every push to `main`.

## Model credits
Add the Sketchfab author and licence for each model here (required for CC-BY):
- maker.glb, takeaway.glb, tea.glb, reserve.glb

## Interactivity layer (v2.0)
`src/interact.js` + `src/interact.css` add: drink customiser and order bag (WhatsApp order), menu search with one-tap add, booking time/seating chips with live summary, keyboard chapter navigation (arrow keys / PageUp / PageDown / Home / End), clickable chapter links, story-highlight notes, spotlight cards, magnetic buttons, scroll-reactive marquee and toasts.
The locked 3D scene is untouched. To remove the whole layer, delete the `import './interact.js'` line and the last line (bridge) in `src/main.js`.
Saved versions: `locked-v1.1` (exactly your uploaded file), `v2.0-interactive` (this).

## v2.1 fixes (found from a screen recording)
- Nav now highlights "Line-up" then "Visit" below the 3D chapters (it used to stick on "Line-up").
- Swirl → brew hand-off: no empty stage; giant background words fade faster so they don't pile up.
- Chapter headlines fade in place instead of sliding back half-hidden.
- Line-up grid is 3 + 3 (was 5 + 1 orphan); 2 columns on tablets, 1 on phones, 6 on very wide screens.
- Footer has room so the floating order button never covers the links.
Saved versions: `pre-recording-fixes` (before), `v2.1-recording-fixes` (this).

## v3.0 entrance
A glass cup slowly fills with coffee (a stream pours in, the surface ripples) while the app loads. The level eases toward real progress and never jumps, then the café doors slide open by themselves (no button) and the hero plays in at that moment. Files: `src/entrance.js` + the entrance block at the end of `src/style.css` + the loader markup in `index.html`.
Saved versions: `pre-entrance` (before), `v3.0-entrance` (this).

## v3.2 fixes
- Top progress line now tracks the entire page and reaches exactly 100% at the footer (it used to freeze after the 3D chapters).
- Entrance: cup fills ~30% faster (about 2.1 s) and the "Ready 100%" text is gone (status text fades out before the cup is full).
Saved versions: `pre-progress-fix` (before), `v3.2-progress-entrance`.
