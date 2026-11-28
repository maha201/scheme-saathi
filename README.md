# Scheme Saathi — V1

Tamil-first, responsive citizen frontend for discovering public benefit schemes. This V1 is browser-only: saved schemes and profile details use localStorage; each catalogue entry links directly to its government source and, where available, application or status portal. No API, login, database, or live scraper is connected.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
```

To make a production build, run `npm run build`; preview it with `npm run preview`.

## Structure

- `apps/web/src/App.tsx` — route-aware citizen UI, interactions and local state
- `apps/web/src/constants/schemes.ts` — compact catalogue summaries with official source links
- `apps/web/src/styles.css` — responsive design system and layouts
- `apps/api/` — reserved for future backend work; intentionally not implemented
- `packages/shared-types/`, `packages/shared-constants/` — reserved for future shared packages
- `docs/` — architecture notes

## Current screens

Home, scheme discovery and search, eligibility questions, saved schemes, nearby e-Sevai guidance, and profile. English/Tamil toggle is included. Profile and saved scheme state persist in the current browser only. Eligibility matching and centre listings are illustrative and do not determine government eligibility or show live locations. Government pages are the final source of truth. The catalogue is summarized from independent official department portals because there is no single government feed that exposes all scheme data to the browser; keeping it simple avoids brittle scraping and browser CORS failures.
