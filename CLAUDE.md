# CLAUDE.md - Eco Viewer

Client demo of near-real-time event counting and occupancy from Eco-Counter counters, published at
`antoniotorres.eu/eco-viewer` next to Field Viewer and Bici Viewer (repository `kobo-viewer`). See `README.md` for the
layout, commands and deploy steps. This repository is public and holds code only: every number on the page is invented.

## Decisions

- Owner decisions of 2026-12-14: a repository of its own, not a third edition of kobo-viewer; Portuguese (pt-PT) and
  English (en-GB), switched on the login screen as in Field and Bici Viewer; invented data that moves by itself; a login
  screen with a shared user, in the style of Field and Bici Viewer.
- The page shows only what the Eco-Visio API v2 allows today with little effort (analysis in the local `eco`
  repository, `ideas/event-monitoring/eco-visio-api-v2.md`). A new block names its API source in its `.src` line.
- Everything shown is computed from the data that has "arrived" (`Monitor` in `site/js/sim.js`), never from the
  simulation's truth, so the transmission delay stays visible, as it would be with real counters.
- Visual system of kobo-viewer (Lato, warm neutrals, square cards, yellow dot), with green as Eco's colour. Chart
  colours green `#2e7a4b` and blue `#2a6fb0` passed the dataviz palette validator; amber and red are for status only.

## Hard rules

- No real counting data, API keys, tokens or real names in the repository. Examples use invented data only.
- No plain login credentials anywhere in the repository: only the salted hash in `site/js/config.js`.
- The page contacts no third party (fonts are local) and never calls the Eco-Visio API.
- Global rules apply by ID. CLOSE-01 is the only closing block.
