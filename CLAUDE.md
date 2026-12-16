# CLAUDE.md - Eco

Client demo of real-time event counting and occupancy from Eco-Counter counters, published at `antoniotorres.eu/eco`
next to Field and Bici (repository `kobo-viewer`). See `README.md` for the layout, commands and deploy steps. This
repository is public and holds code only: every number on the page is invented.

## Decisions

- Owner decisions of 2026-12-14: a repository of its own, not a third edition of kobo-viewer; Portuguese (pt-PT) and
  English (en-GB), switched on the login screen as in Field and Bici; invented data that moves by itself; a login
  screen with a shared user, in the style of Field and Bici.
- The page shows only what the Eco-Visio API v2 allows today with little effort (analysis in the private `hub`
  repository, `ideas/eco/event-monitoring/eco-visio-api-v2.md`). A new block names its API source in its `.src` line.
- Everything shown is computed from the data that has "arrived" (`Monitor` in `site/js/sim.js`), never from the
  simulation's truth, so the transmission delay stays visible, as it would be with real counters.
- Visual system of kobo-viewer (Lato, warm neutrals, square cards, yellow dot), with green as Eco's colour. Chart
  colours green `#2e7a4b` and blue `#2a6fb0` passed the dataviz palette validator; amber and red are for status only.
- Name and address: owner decision of 2026-12-16 (task drop-viewer in the `hub` repository): "Eco" at
  `antoniotorres.eu/eco`, formerly Eco Viewer at `/eco-viewer`, which moves on to the new address (302 for two weeks,
  then 301, never removed); the repository becomes `eco`. `worker/site.js` asks GitHub Pages at `/eco-viewer`, then
  `/eco` on a 404, so the rename leaves no gap.

## Hard rules

- No real counting data, API keys, tokens or real names in the repository. Examples use invented data only.
- No plain login credentials anywhere in the repository: only the salted hash in `site/js/config.js`.
- The page contacts no third party (fonts are local) and never calls the Eco-Visio API.
- Names the browser keeps never change: `eco.login`, `eco.lang`, `eco.lang.changed`, `eco.moved`
  (`tests/names.test.mjs` fails if one does).
- Global rules apply by ID. CLOSE-01 is the only closing block.
