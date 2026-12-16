# Eco

A client demo of real-time event counting and occupancy, published at `https://antoniotorres.eu/eco/`, next to Field
and Bici. It shows what a fair or exhibition organiser could see today, with little
effort, from Eco-Counter counters read through the Eco-Visio API v2: people inside against capacity, arrival pace,
the day curve with the transmission delay, alerts, per-door counts, travel modes, bicycle parking and individual
passages.

Everything on the page is invented: the fair, the doors and every number. A seeded simulation replays one Saturday
with an accelerated clock, and the page computes everything only from the data the counters have "sent" so far.
The page never calls the Eco-Visio API.

The idea, the API analysis and its open questions live in the private `hub` repository (`ideas/eco/event-monitoring/`):
they summarise documentation read behind a sign-in, so they are never published here.

## Layout

| Path | What |
|---|---|
| `site/index.html` | The page: splash and login, then the dashboard (Portuguese pt-PT and English en-GB, chosen on the login) |
| `site/js/sim.js` | The invented day and the monitor that replays it from the counters' sends (pure, tested) |
| `site/js/main.js` | The demo clock and the drawing of every section |
| `site/js/charts.js` | SVG charts, the venue plan, tooltips and keyboard hover |
| `site/js/gate.js`, `login.js`, `config.js` | Splash and login screen; only a salted hash of the login is committed |
| `site/js/visit.js` | The demo for visitors without the login: "Vê a demonstração" opens the dashboard with a guided visit |
| `site/js/i18n.js`, `en.js`, `demo-en.js` | The language: Portuguese texts stay in the page and in the code as ``tx`...` ``; `en.js` and `demo-en.js` hold their English, and `tests/i18n.test.mjs` fails on a missing one |
| `site/css/app.css` | The visual system of Field and Bici, in green |
| `site/vendor/lato/` | Lato v25, unmodified files under the SIL OFL, so the page contacts no third party |
| `worker/site.js` | Cloudflare Worker that serves the GitHub Pages files at `antoniotorres.eu/eco` and moves `/eco-viewer` on to it |
| `tools/login-hash.mjs` | Prints a new login hash |
| `tests/` | Smoke test and unit tests (`node --test`) |

## Commands

| Command | What it does |
|---|---|
| `npm test` | Smoke test (page, every script parses, no plain login), then the unit tests |
| `python -m http.server 8765 --bind 127.0.0.1 -d site` | Serves the page at `http://127.0.0.1:8765/` |
| `node tools/login-hash.mjs` | Asks for a user and a password and prints the `LOGIN` block for `site/js/config.js` |

No dependencies to install: Node 22 runs the tests.

## Deploy

1. GitHub: repository `antoniotorres-clients/eco-viewer` (to be renamed `eco`), public (Pages on the Free plan needs
   it; the repository holds no data or secrets). Settings, Pages, Source: GitHub Actions. A push to `main` runs
   `deploy.yml`, which publishes `site/` to `https://antoniotorres-clients.github.io/<repository>/`.
2. Cloudflare, zone `antoniotorres.eu`: Workers and Pages, the Worker of this page; paste `worker/site.js`, deploy.
   Its routes: `antoniotorres.eu/eco` and `antoniotorres.eu/eco/*`, and the old address `antoniotorres.eu/eco-viewer` and
   `antoniotorres.eu/eco-viewer/*`. Never remove the old routes: links shared before use them. Each route must name the
   Worker; "Workers are disabled on this route" means it serves nothing.
3. Check `https://antoniotorres.eu/eco/`: the splash, the login, then the dashboard; and "Vê a demonstração", which
   opens the dashboard with the guided visit. `https://antoniotorres.eu/eco-viewer/` answers 302 to `/eco/`.

The Worker asks GitHub Pages at `/eco-viewer` first and at `/eco` when that answers 404, so the repository can be
renamed with no gap (GitHub Pages does not redirect after a rename). The old address moves on with a 302 while the
change is recent; a browser keeps a 301 for ever, which would loop if the change were reverted.

The GitHub Pages address moves visitors on to `antoniotorres.eu/eco/` (script `address` in `index.html`), so set up the
Worker routes right after the first deploy.

## Login

Who has no login can open the demo from the login screen: the same dashboard, with a guided visit that holds the
clock at 17:05 and lets it run at the end. Nothing is remembered, so a reload asks again.

The login screen keeps passers-by out and nothing more: the code is public and the check runs in the browser. Only a
salted PBKDF2 hash is committed. To change the login, run `node tools/login-hash.mjs`, paste the output into
`site/js/config.js` and deploy; every browser is then asked again.
