# Peaks Counter

A small offline-capable web app (PWA) for tracking how many times you've reached each mountain peak.

- Add peaks with a name and optional elevation.
- Tap **+1** to log an ascent. Each ascent is stored as a dated entry and the count is derived from them.
- Mis-tapped? Hit **Undo** in the toast, or remove any entry from the peak's history.
- Log earlier ascents with a date picker on the peak's page.
- **Korona Gór Polski**: the 28 KGP peaks are built in. A progress card (e.g. 7/28) opens the full list of remaining and reached peaks, where you can add a missing one in a tap. Your peaks link automatically by name (case and Polish diacritics ignored, plus aliases like Diablak or Wysokie Skałki), or by hand from the peak's page. Reached KGP peaks get a 👑 KGP badge.
- Works offline and can be installed to your home screen ("Add to Home Screen" / "Install app").

## Where data lives

Everything is stored in your browser's `localStorage` on the device (key `peaks-counter:v1`). Nothing is sent to a server. Clearing site data or uninstalling the browser will erase it, so export a backup now and then.

## Backup and restore

At the bottom of the peak list, **Backup → Export to file** downloads a `peaks-counter-YYYY-MM-DD.json` file with all peaks and ascents. **Import from file** reads such a file and asks how to apply it:

- **Merge** keeps everything on this device and adds what's new. Peaks are matched by id, then by name (case-insensitive), and ascents already present are skipped, so importing the same file twice changes nothing. Handy for combining data from two devices.
- **Replace all** makes this device match the file exactly (asks for confirmation).

## Development

```sh
npm install
npm run dev      # http://localhost:5173/
npm test
npm run build    # outputs dist/
```

## Deployment (Cloudflare Pages)

The repo is private, so the app is hosted on Cloudflare Pages (free plan), which builds straight from GitHub.

One-time setup:
1. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git** and pick `pambuk/peaks-counter`.
2. Production branch: `main`. Framework preset: **Vite** (or None). Build command: `npm run build`. Output directory: `dist`.
3. Save and deploy. The app is served at `https://<project>.pages.dev/`.

Every push to `main` then redeploys, and pull requests get preview URLs. The site is served from `/`; set a `BASE_PATH` env var if you ever host it under a sub-path.
