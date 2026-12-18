# CLAUDE.md - Eco

Demo of real-time event occupancy, at `antoniotorres.eu/eco`. Plain JavaScript, no build step, pt-PT and en-GB.

Layout, deployment, architecture and the reasons behind decisions are in the private `hub` repository, `docs/eco/`
(a sibling folder on the owner's machine). Read `decisions.md` there before changing behaviour, and record new decisions
there, never here: this repository is public and holds code only.

## Hard rules

- No real counting data, API keys, tokens or real names. Examples use fictional data only.
- No login credentials in the repository: only the salted hash in `site/js/config.js`.
- The page contacts no third party.
- Everything shown is computed from the data that has "arrived" (`Monitor` in `site/js/sim.js`), never from the
  simulation's truth.
- Names the browser keeps never change (`tests/names.test.mjs`).
- `npm test` passes before any commit.
- Global rules apply by ID. CLOSE-01 is the only closing block.
