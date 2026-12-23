# Novels Reader (original site is private)

A Material 3 Expressive light novel & book metadata catalog paired with an offline browser-based e-book reader, built with Next.js 16, React 19, and Tailwind CSS v4.

## Workspaces

Both workspaces are strictly separated from the launcher at `/`:

1. **Metadata Database (`/database`, `/series?id=...`, `/read?id=...&ch=...`, `/profile`, `/stats`, `/status`, `/support-author`)**
   - Live, browser-cached, deduplicated metadata from [AniList GraphQL](https://graphql.anilist.co) (light novels — staff, tags, release dates, ratings, characters, related titles, official links) and [Gutendex](https://gutendex.com) (summaries, subjects, catalog links). Both endpoints are CORS-open so the entire app deploys cleanly as a static GitHub Pages export (`output: "export"`).
   - Zero copyrighted prose, zero direct book download links, zero bundled static catalog dumps.
2. **Local Reader & Shelf (`/library`, `/epub`, `/library/profile`)**
   - Import DRM-free **`.epub`**, **`.pdf`**, **`.txt`**, **`.md`** files or nested folders directly in the browser (`jszip`, `pdfjs-dist`, `DOMParser`). Nothing is uploaded.
   - Persistent IndexedDB v2 backend with three stores (`books`, `bookmarks`, `sessions`), reading streaks, 12-week activity heatmap, daily/yearly goals, ratings, notes, and JSON backup/restore.
   - Full reader chrome: floating / side-rail / classic layouts, split-track seekbar, 19 font families, M3 Expressive themes, chapter sidebar, bookmarks, keyboard shortcuts, auto-scroll, and Web Speech TTS read-aloud.
   - Dedicated offline profile (`localStorage` + IndexedDB) isolated from the Metadata Database.

## PWA

Includes `/manifest.webmanifest` and a shell service worker (`/sw.js`) for direct one-tap installation on supported browsers, with manual instructions fallback on iOS Safari.

## Development

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run build
```



# Credits
Thanks to [@Bittu5134](https://github.com/Bittu5134) for the inspiration for this site , Actually Novels-reader is the idea inspired from : https://orv.pages.dev/
