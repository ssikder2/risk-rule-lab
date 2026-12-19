# Risk Rule Lab

A small browser playground for checkout risk decisions. You turn point-based rules on or off,
change how many points each rule adds and where the approve / review / decline cutoffs sit, then
replay a labeled batch of 300 made-up transactions. You see right away which fraud gets caught,
which slips through, and which good customers get blocked.

Live: https://ssikder2.github.io/risk-rule-lab/

*Inspired by problems in online payments risk. It is not affiliated with any company, and all data is made up.*

## What you can do

- **Rule editor.** Six rules: new device, shipping country differs from card country, amount over 5x the
  account's usual, 3+ attempts in 10 minutes, account younger than 14 days, and high-resale category.
  Each one can be switched off or given a different number of points. Each rule also shows how many
  transactions it fires on.
- **Cutoffs.** A total at or above "review at" goes to manual review. At or above "decline at" it is declined.
- **Replay results.** Counts and percentages for fraud caught, fraud sent to review, fraud missed
  (and the dollars lost), good customers declined (and the sales blocked), the size of the review
  queue, and auto-approvals. Stacked bars show how fraud and good customers were split.
- **Compare versions.** Save two setups as A and B. You get a side-by-side table of results and
  settings, plus a list of every transaction whose outcome changed. Each one shows *why* it changed
  (for example "New account: 15 → 25 pts; Decline cutoff: 70 → 60"), both point breakdowns, and whether
  the change was better or worse given the label.
- **Transactions table.** Filter by fraud missed, fraud caught, good customers declined, review queue, and more.

## How it works

```
 transaction ─┐
              ├─► for each enabled rule: does it match? ──► yes: add its points
 setup ───────┘                                            │
                                                           ▼
                                   total score ──► < review at      → approve
                                                   < decline at     → review
                                                   otherwise        → decline
                                                           │
 label (isFraud) ──────────────────────────────────────────┤
                                                           ▼
                fraud:  decline = caught   review = analyst   approve = missed
                good:   decline = false decline   review = analyst   approve = correct
```

The only math involved is adding points, counting, and percentages.

| File | Job |
| --- | --- |
| `js/rules.js` | The rule library (each rule's condition and default points) and the default setup |
| `js/scoring.js` | Scores one transaction: adds points from matching rules, applies the cutoffs |
| `js/replay.js` | Scores the whole batch and compares each decision to its label to count outcomes |
| `js/compare.js` | Replays two setups, finds transactions whose outcome changed, and explains why |
| `js/ui.js` | Builds the HTML for metrics, bars, tables and the comparison (it holds no logic) |
| `js/main.js` | App state and event wiring. Every edit re-runs the replay |
| `data/transactions.js` | 300 sample transactions, 24 of them fraud (8%) |

With the default rules, 13 of the 24 fraud cases are declined, 6 go to review and 5 are missed.
3 good customers are declined, among them a traveler making a large first-time purchase abroad on a new phone.

## How to run it

Open `index.html` in any modern browser. You don't need a server, a build step or an internet connection.
GitHub Pages serves the same files as they are (`.nojekyll` is included).

## Design decisions and tradeoffs

- **Plain scripts instead of ES modules, and data in a `.js` file instead of fetching `.json`.**
  Browsers block module imports and `fetch` for pages opened from `file://`. Loading plain scripts
  in order means the page works when double-clicked. Each file attaches its functions to one
  `window.RiskLab` namespace, so the files still act as small modules. The data file is pure JSON
  assigned to a variable.
- **Fixed rule conditions, editable points.** Thresholds like "5x" and "14 days" are fixed so the
  controls stay simple. Points and cutoffs are the levers a risk team actually tunes day to day.
- **A rule's points either count fully or not at all.** Additive points are easy to explain to
  non-technical partners. Each decision can be traced back to the rules that fired, and that trace
  is shown on every row.
- **"Better / worse" is judged by the label.** A fraud case that moves toward decline counts as better.
  A good customer who moves toward approve counts as better. Review is treated as in between, though
  in practice it costs analyst time.
- **Small hand-made dataset.** The 300 rows were written by hand to include clear fraud, borderline
  cases and innocent look-alikes (travelers, gift-givers, people with a new phone), so the trade-offs
  are visible. It is far too small to support real statistical conclusions.

## What I'd do next

- Let the visitor edit rule thresholds (for example 3x vs 5x) as well as points.
- Add a cost model (fraud loss vs. lost sale vs. analyst minutes per review) to show one "net cost" number.
- Add a sweep that tries every decline cutoff and lists the results in a table.
- Load a CSV of your own transactions in the browser.
- Keep saved versions in `localStorage` so they survive a reload.

## Built with Claude Code

This project was built by Shams Sikder with Claude Code (AI-assisted). The design, code and sample
data were written with AI help and reviewed by the author.
