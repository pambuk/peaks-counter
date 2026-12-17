# Peaks Counter

A small offline-capable web app (PWA) for tracking how many times you've reached each mountain peak.

- Add peaks with a name and optional elevation.
- Tap **+1** to log an ascent. Each ascent is stored as a dated entry and the count is derived from them.
- Mis-tapped? Hit **Undo** in the toast, or remove any entry from the peak's history.
- Log earlier ascents with a date picker on the peak's page.
- Works offline and can be installed to your home screen ("Add to Home Screen" / "Install app").

## Where data lives

Everything is stored in your browser's `localStorage` on the device (key `peaks-counter:v1`). Nothing is sent to a server. Clearing site data or uninstalling the browser will erase it, so a backup/export is a good idea.

## Development

```sh
npm install
npm run dev      # http://localhost:5173/peaks-counter/
npm test
npm run build    # outputs dist/
```

## Deployment

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`.
One-time setup: in the repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.
The site is served from `/<repo-name>/`; set `BASE_PATH` to change that.
