# Siena Product OS

The app Siena's product org runs on: the roadmap, the bets and their owners, every metric with its definition, target and the person who acts when it moves, the decision log, the weekly, monthly and quarterly cadence, how PMs are reviewed, and what sales, deployment and CS need to know.

Live at https://productos.ferrisworks.dev (Render static site, blueprint render.yaml). Built for the Siena product leadership case (Nov 2026). The Shopping Agent it tracks as a bet lives in a separate public repo, [siena-shopping-agent-public](https://github.com/erickyferris-git/siena-shopping-agent-public).

## How it works

- **The data is the product.** Everything on the site comes from `data/*.json`. No database, no build step. Git is the history: every status change and decision has an author and a date.
- **PMs record results in Claude Code.** After a meeting, the owner edits the JSON (or asks Claude Code to), opens a pull request, and Render redeploys on merge. That matches how Siena builds: PMs are builders.
- **Rules are enforced, not hoped for.** `npm run check` fails the pull request if a bet has no single owner, a metric lacks a definition, target or actor, a decision names who to tell but not what changes for them, a dated roadmap item has no date, or engineers don't add up to 13.
- **Flags come from the data.** `lib.js` computes health flags (no demo in 14 days, metric not updated in 14 days, at risk two weeks running, decision past due, no baseline) and shows them on the Team page. Nobody writes a status report.
- **Everyone else finds out automatically.** `npm run digest` turns the week's decisions and updates into the Friday post for #product-updates.

## Files

| File | Holds |
|---|---|
| `data/org.json` | People, product lines and their stance, engineers by area, ARR plan, assumptions |
| `data/bets.json` | Bets: owner, thesis, what the customer and Siena get, moat, kill metric and rule |
| `data/metrics.json` | Every metric: definition, target, current, source, who acts, what they do |
| `data/roadmap.json` | Dated and open-ended work by quarter, the two gates, what we refuse to build |
| `data/decisions.json` | Decided and open calls with owner, rejected options, revisit trigger, who to tell |
| `data/cadence.json` | Meetings, PM review practice, off-track signals, deployment and comms rules |
| `data/updates.json` | Shipped, coming, cut, each with a sell-it status |
| `data/models.json` | What each bet is watching for in the next model release, and the release log |

## Run it

```
npm run dev      # serves on http://localhost:4173
npm run check    # rule check, also runs in CI
npm run digest   # Friday digest, add --since YYYY-MM-DD
```

## Assumptions

Siena's real numbers weren't available. Every assumed number is on the Plan and people page, with the ones to ask for first marked. PM names are roles until the team is known. Metrics with no baseline say so instead of showing a guess.
