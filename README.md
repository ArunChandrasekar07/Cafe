# Thuli Coffee Room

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
