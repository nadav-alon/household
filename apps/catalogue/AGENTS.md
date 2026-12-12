# home-catalogue

Offline PWA tracking what the household has, is running low on, or is out of, with per-shop Calendar export

Repo-wide instructions are in the root `../../AGENTS.md`; this file holds only what is particular to this package.

## UX mode

`npm run ux -- --scenario <name>` starts the local Household from `data-platform/local` with the scenario seeded (default `owner-with-items`; an unknown name fails with the known list), then serves the app in the `ux` Vite mode and prints the URL once ready. The app takes port **5183** (`UX_PORT` in `scripts/uxArgs.ts`) when it is free, otherwise a free port of the run's own (set `UX_APP_PORT` to choose one); read the URL from the `ux ready:` line, which is `http://127.0.0.1:5183/home-catalogue/` when uncontended. The emulators use Auth `9299`, Firestore `8290` and hub `4600` when those are free, otherwise free ports of the run's own, so it can run beside another app's session (set `DATA_PLATFORM_AUTH_PORT`, `DATA_PLATFORM_FIRESTORE_PORT` and `DATA_PLATFORM_HUB_PORT` to choose them; the run prints the ones it took). Java must be on the PATH. Turboable: a run beside another checkout's session takes its own ports.
