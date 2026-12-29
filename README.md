# ⛰️ Peaks Counter

A tiny pixel-art web app for counting how many times you've stood on each mountain summit.

Add a peak, tap **+1** when you reach it, and watch the counter (and the confetti) go up. It runs in the browser, works offline, and installs to your phone's home screen like a native app. There are no accounts and no server: your climbs stay on your device.

**Try it: [peaks-counter.pages.dev](https://peaks-counter.pages.dev/)**

![Peak list, peak details, Korona Gór Polski progress, and night theme](docs/screenshots.png)

## Features

- **Count ascents.** Add peaks with a name and optional elevation, then tap **+1** on a summit day. Every ascent is a dated entry, so you also see when you last climbed each peak. The most recently climbed peaks come first.
- **Smarter adding.** Start typing and the app suggests matching Korona Gór Polski peaks with their height. If a peak is already on your list, it says so and offers to open it, so climbs don't get split between two entries.
- **Fix mistakes.** Hit **Undo** in the toast, **−1** on the peak's page, or remove any single entry from a peak's history.
- **Log past climbs.** Pick a date on the peak's page to add ascents from previous seasons.
- **Timeline.** See every climb grouped by year, with totals and a star on each peak's first climb. Visit notes show up here too.
- **Notes on visits.** Add an optional note to any ascent in a peak's history: who you went with, the route, the weather.
- **Korona Gór Polski.** The 28 peaks of the Crown of Polish Mountains are built in. A progress card (e.g. 5/28) opens the full list of reached and remaining peaks, where you can add a missing one in a tap. Your peaks link automatically by name (ignoring case and Polish diacritics, with aliases such as Diablak), or by hand. Don't need it? Switch it off in Settings.
- **Pixel-art look** with a mountain landscape, day and night themes, and pixel confetti on every climb (a bigger gold burst for a new KGP peak). Confetti is skipped if your system asks for reduced motion.
- **English and Polish.** The language follows your browser and can be changed in Settings.
- **Offline and installable.** It's a PWA: use "Add to Home Screen" (iOS) or "Install app" (Android, desktop).
- **Backup and restore** to a JSON file, for moving between devices.

## Your data

Everything is stored in your browser's `localStorage` on the device you use. Nothing is sent anywhere, and nobody else who uses the app can see your peaks.

That also means clearing the site's data, or losing the phone, erases your climbs. Export a backup now and then:

- **Settings → Backup → Save to file** downloads `peaks-counter-YYYY-MM-DD.json` with all peaks and ascents.
- **Import from file** reads such a file and lets you choose:
  - **Merge** keeps what's on this device and adds what's new. Peaks are matched by id, then by name, and ascents already present are skipped (a missing note is filled in, your own notes are kept), so importing the same file twice changes nothing. Handy for combining two devices.
  - **Replace all** makes this device match the file exactly (asks first).

If the saved data ever gets damaged and can't be read, the app doesn't start over with an empty list. It sets the unreadable data aside, tells you, and offers to import a backup, download the damaged copy (it can often be repaired), or start fresh.

## Run it yourself

You need Node.js 22 or newer.

```sh
npm install
npm run dev      # http://localhost:5173/
npm test         # unit tests (vitest)
npm run build    # production build in dist/
```

Built with React, TypeScript, Vite and [vite-plugin-pwa](https://vite-pwa-org.netlify.app/). Fonts are [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) via Fontsource. The landscape and icons are pixel art drawn as inline SVG in `src/PixelArt.tsx`.

### Where things live

| File | What it does |
| --- | --- |
| `src/App.tsx` | Screens: peak list, peak details, KGP list, settings |
| `src/model.ts` | Data model (peaks, ascents) and pure update functions |
| `src/timeline.ts`, `src/Timeline.tsx` | All climbs by year |
| `src/storage.ts` | Saving to `localStorage` |
| `src/Recovery.tsx` | The screen shown when saved data can't be read |
| `src/backup.ts` | JSON export, import, merge |
| `src/kgp.ts` | The 28 Korona Gór Polski peaks and name matching |
| `src/i18n.ts` | All UI text in English and Polish |
| `src/settings.ts` | Language, theme and KGP preferences |
| `src/PixelArt.tsx`, `src/confetti.ts`, `src/styles.css` | The pixel look |

Want to track a different peak list, or add a language? `src/kgp.ts` and `src/i18n.ts` are the places to start.

## Host your own copy

The build is a plain static site, so any static host works (Cloudflare Pages, Netlify, GitHub Pages, your own server).

On Cloudflare Pages, for example: **Workers & Pages → Create → Pages → Connect to Git**, pick your fork, and use build command `npm run build` with output directory `dist`. Every push to the production branch then redeploys.

The app expects to be served from the site root. If you host it under a sub-path (for example `https://you.github.io/peaks-counter/`), build with `BASE_PATH=/peaks-counter/ npm run build`.

## License

[MIT](LICENSE). Use it, change it, share it.
