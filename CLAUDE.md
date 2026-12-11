# Parlay Intelligence

A personal parlay analysis web app: pulls live odds, injuries, news and
standings, estimates each leg's fair probability, adjusts for correlation,
and suggests 3-16 leg parlays with filterable risk and reward. It **never
places bets**; it only informs the user's own decisions.

## Stack

- One static page: `index.html` (HTML, CSS and all JavaScript inline). No
  build step, no framework, no npm dependencies.
- `sw.js`: service worker. Network-first for the app shell, offline fallback
  from cache; odds and stats APIs are never cached.
- `manifest.webmanifest` + icons: installable as a phone app.
- Hosted on **GitHub Pages from `main`**: anything pushed to `main` is live
  within a minute. Work on a branch and merge when it's checked.

## Data sources

- Odds: SportsGameOdds (`x-api-key` header) and The Odds API (`apiKey`
  query parameter). Keys are typed into the app's settings and stored only in
  the user's browser (`localStorage`, prefix `pi_`, via `store`).
- Injuries, news, standings, scores: ESPN public JSON feeds
  (`site.api.espn.com`), no key.
- **Sample mode** works with no keys; use it for testing so free API quota
  isn't spent.

## Rules

- **Never put an API key in the repo.** The repo is public. Keys come from
  `store.get("sgoKey")` / `store.get("key")` only. The `key-guard` hook blocks
  edits that add a key-like literal.
- **The math must be right.** Prices are American odds; convert with
  `am2dec` / `dec2am`. Fair probability comes from no-vig book consensus
  (sharp books weighted), then the model adjusts it; `edge = model - fair`.
  Parlay probability multiplies legs and then applies `corrFactor`; blocked
  correlations (both sides of one market, ML + spread of the same team) must
  never be combined. Any change to pricing, correlation, parlay search or
  `gradeLeg`/`gradeBets` gets a review by the `odds-math-checker` agent.
- Plain language, no hype: the app is a numerate analyst, not a tout. Show
  true odds in words. Keep the responsible-gambling link.
- Keep it one file and dependency-free unless the user asks otherwise. Keep
  the mobile-first layout (bottom tab bar on phones) and 44px touch targets.
- Colour carries meaning only: green value, amber caution, red risk/injury,
  yellow for actions.
- After editing `index.html`, the `syntax-check` hook compiles every inline
  script; fix any error it reports before continuing.

## Testing

- Serve locally (the service worker needs http://localhost):
  `npx --yes http-server -p 8080 -c-1 .` (or `python -m http.server 8080`),
  then open http://localhost:8080.
- With the Playwright MCP: open the page in sample mode, click through every
  tab (Games, Parlays, My Slip, bets), read console errors, and check a phone
  viewport (390x844) as well as desktop. Screenshot anything that changed.
- When live data matters, ask the user before using their keys, and keep
  requests minimal (The Odds API's free tier is small).

## Shipping

Commit on a branch, check it locally, then merge to `main` (GitHub Pages
deploys it). Bump the cache name in `sw.js` (`pi-shell-vN`) only when the
shell files list changes.
