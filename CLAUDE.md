# foxeats

Web-hosted calorie tracker. PWA (installable, works offline) with first-class support for both mobile and desktop.

## Tech stack (decided)

- **Frontend:** React + Vite (TypeScript)
- **Styling / UI:** Tailwind CSS + shadcn/ui (components live in `src/components/ui/` and are owned/edited directly)
  - Add components with `npx shadcn@latest add <name>`. Config is in `components.json` (preset `b1vv6LA2KW`: `base-sera` style, Base UI primitives, lucide icons), so new components match the existing ones.
  - Don't hand-write components that shadcn provides, and don't mix in Radix-based ones.
- **Backend:** PocketBase (SQLite, auth, REST API, realtime)
- **Hosting:** self-hosted on a Raspberry Pi — PocketBase runs there and also serves the built frontend
- **Reverse proxy:** Nginx on the Pi terminates HTTPS and proxies to PocketBase. It must not be exposed directly, only via Nginx.
  - PocketBase realtime uses SSE: the proxy location needs `proxy_http_version 1.1`, `proxy_set_header Connection ''`, `proxy_buffering off`, and a long `proxy_read_timeout`.
  - Pass `Host`, `X-Real-IP` and `X-Forwarded-For`/`-Proto` so PocketBase sees real client IPs (configure trusted proxy headers in PocketBase settings).
  - Serve `index.html`, `sw.js` and `manifest.webmanifest` with `Cache-Control: no-cache` so PWA updates are picked up; hashed assets can be cached long-term.
- **PWA:** `vite-plugin-pwa` (Workbox) for the manifest and service worker
- **Local offline store:** Dexie.js (IndexedDB)
- **Food / calorie data:**
  - Open Food Facts — barcode lookups and packaged foods; no API key, called directly from the client
  - USDA FoodData Central — generic/whole foods; requires an API key, so proxy it through a PocketBase hook (never ship the key to the client)
- **Barcode scanning:** use the native `BarcodeDetector` API where available (Chrome on Android); otherwise fall back to `zxing-wasm` (e.g. via the `barcode-detector` polyfill, which wraps it in the same API). Lazy-load the fallback only when native support is missing so it doesn't bloat the main bundle. iOS support is not a requirement.
- **Process management:** PocketBase runs as a systemd service on the Pi (starts on boot, restarts on failure), bound to `127.0.0.1:8090` behind Nginx.
- **Backups:** PocketBase's built-in scheduled backups (Settings → Backups), run **weekly** (cron e.g. `0 3 * * 0`) with a small `maxKeep`, uploaded to **Backblaze B2** via PocketBase's S3-compatible backup storage. Data is tiny, so this stays within B2's free 10 GB tier. Litestream was considered and rejected — continuous replication is unnecessary for weekly backups and adds SD card writes.

## Constraints

- **Raspberry Pi target:** keep the backend lightweight. Don't introduce services that need heavy containers or lots of RAM.
- **SD card storage:** the Pi runs from an SD card. Keep server-side disk writes low (no chatty logging or unnecessary DB writes), and treat offsite backups of `pb_data/` as essential, since SD cards wear out and can corrupt on power loss.
- **Build off-device:** build the frontend on the dev machine; deploy only the static build output and the PocketBase binary (ARM64) to the Pi.
- **HTTPS is required** for PWA install, service workers, and camera access (barcode scanning). The TLS certificate on Nginx is already set up and managed outside this project.
- **Offline-first:** the app must keep working when the Pi or the network is unreachable; writes go to local storage first and sync to PocketBase later.
- **Responsive:** every screen must work at phone width and on desktop.

## Documentation (`docs/`)

Read the relevant doc before working on a feature, screen, or domain model it covers.

- `docs/calorie-tracker-spec.md` — **Product spec.** Business glossary (the bold terms are canonical), conceptual data model, navigation and global behaviour, and the flows for Today, the add flow, Foods and Recipes (Library), and History. Reference it when deciding what a feature should do or what a term means.
- `docs/calorie-tracker-work-items.md` — **Work items and progress tracker.** Epics E0–E14 (project setup through History) with Rules/UX, and Depends on sections. Reference it when picking up or scoping a task, and check an item's dependencies before starting it. Derived from the spec, so the spec wins on conflicts.
  - **Progress is tracked in this file.** Each work item has a Status line (Not started / In progress / Done / Deferred) and the Epics table shows each epic's status and done count. When you start, finish or defer an item, update its Status line and its epic's row in the same change. The legend is at the top of the file.

## Git workflow

- Work directly on `main`, in small commits, one per feature or work item.
- Run `npm run build` and `npm run lint` before pushing, and push after each finished item.
- Use a branch only for risky or experimental work, and squash it into `main`.

