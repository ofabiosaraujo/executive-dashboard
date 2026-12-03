# Executive Dashboard & Weekly Report

**▶ [Open the live demo dashboard](https://ofabiosaraujo.github.io/executive-dashboard/)**
 · [weekly e-mail](https://ofabiosaraujo.github.io/executive-dashboard/email.html)
 · the PowerPoint deck downloads from the dashboard's *Baixar apresentação* button

A weekly executive dashboard and its automated weekly report, built for a
regional unit of a Brazilian R&D institute. It turned a
week of manual spreadsheet consolidation into a daily unattended routine:
download the sources, regenerate every data block, rebuild the dashboard,
generate the PowerPoint deck and the e-mail briefing, publish, and **verify
that what is online is byte-for-byte what was just built**.

> **All data in this repository is fictitious.** Client, project and people
> names were replaced by invented ones, free text was replaced by placeholder
> sentences, monetary values were rescaled, and personal records were shuffled
> so no row describes a real person. The code is the real code, with internal
> hostnames, accounts and access lists removed. The user interface and the code
> comments are in Portuguese, the language of the team that used it.

![Revenue tab](docs/screenshots/dashboard-fat.png)

## What it produces

| Output | What it is |
|---|---|
| **Dashboard** | A single self-contained HTML file (no CDN, fonts embedded): revenue vs. target, sales pipeline, project portfolio, HR (recruiting funnel, headcount, attrition), cost centers, support areas, infrastructure and the 5-year strategic plan KPIs |
| **Per-profile cuts** | The same build cut by audience (e.g. an HR-only file). Data from other tabs is *removed from the file*, not just hidden |
| **Weekly Report deck** | A `.pptx` generated with pptxgenjs from the same numbers. Every chart is drawn from data: no screenshots, so it can never go stale |
| **Recruiting report** | A second `.pptx` for the HR team |
| **E-mail briefing** | An Outlook-safe HTML e-mail (tables, PNGs drawn by hand with `zlib`), sent every Friday |

| | |
|---|---|
| ![Home](docs/screenshots/dashboard-home.png) | ![Pipeline](docs/screenshots/dashboard-nn.png) |
| ![Projects](docs/screenshots/dashboard-dom.png) | ![Recruiting](docs/screenshots/dashboard-drh-vagas.png) |
| ![Cost centers](docs/screenshots/dashboard-sga.png) | ![Strategic plan KPIs](docs/screenshots/dashboard-pe-kpis.png) |

<img src="docs/screenshots/weekly-email.png" width="360" alt="Weekly e-mail briefing">

## Run it

Requirements: Python 3.10+, Node 18+, a Chromium-based browser for the tests.

```bash
cd dashboard
npm install
python demo.py        # build dashboard + decks + e-mail from the demo data
```

Then open `dashboard/saida/Dashboard_Executivo_Demo.html`.
`demo.py` runs the same steps as the production routine, minus the parts that
need the company's systems (downloads, Power BI / Prophix exports, publishing).

Tests (they render every tab and sub-tab in a headless browser):

```bash
node testes/errchk.js   # page errors
node testes/dbg2.js     # every tab and sub-tab renders, no console errors
node testes/audit.js    # empty blocks, NaN, overflowing widths
node testes/dltest.js   # the embedded .pptx matches the file on disk
```

## Architecture

```
sources (SharePoint spreadsheets, Power BI, Prophix, Jira, SSAS cube, slides)
   │  downloaders (Playwright, using the Windows SSO session; not included here)
   ▼
geradores/*.py ── one generator per block ──▶ dados/*.js|json
   │                                              │
   │                         build.py: concatenates templates + data blocks
   ▼                                              ▼
ppt/deck.js, drh/report_rs.js           saida/Dashboard_*.html (+ paineis.json)
report/gerar_briefing.js                      │
                                              ▼
                     publish → download what is online → compare SHA-256
```

- **`build.py` only concatenates.** It reads no spreadsheet and computes
  nothing. If a number is wrong, the bug is in a generator or in the source,
  never in the build. Each data block replaces one marker in the templates, and
  the build fails if any marker is left over.
- **Generators share one contract:** exit code `0` written, `3` source missing
  (the routine keeps last week's block and goes on), `1` source arrived broken
  (the routine stops and reports). Every block carries its own source and date,
  and the dashboard footer shows them: different weeks living side by side is
  normal, hiding it is not.
- **`paineis.json`** maps each identity role to the file it receives. The
  server reads it instead of keeping a second permission table that could drift.

## Lessons that became rules

These came from real incidents. Each one cost a week of wrong numbers.

1. **Find things by label, never by position.** Sheets, columns and rows are
   located by their header text. Spreadsheets change layout without notice: one
   week the revenue footer moved three rows and a positional read returned the
   wrong total, silently.
2. **A label that doesn't match must scream, not become a column of nulls.**
   When HR renamed a column, prefix matching stopped finding it and every row
   came back `None`. The dashboard published "33 of 64 openings without a
   forecast" with a straight face. Now each generator records the label it
   actually matched (`meta.rotulos`, printed in the UI) and lists missing
   columns as a warning. Two logical fields resolving to the same column kill
   the build.
3. **Don't derive a classification the source already carries.** If the
   spreadsheet has a status column, that column *is* the status. A correction
   map for a source error has an expiry date: once the owner changes the data on
   purpose, the map silently becomes the bug.
4. **Color is data, and color has tint.** HR classifies by painting cells.
   Theme color 0 with a negative tint is *grey*, not white; ignoring the tint
   inflated "openings in progress" from 77 to 96. Reading styles with openpyxl
   took over an hour, so `drh/cores_xlsx.py` reads just the two needed columns
   straight from the XML in the `.xlsx` (3 s), verified cell by cell against
   openpyxl.
5. **When parts don't add up to the total, show both.** Never pick one in
   silence. The dashboard prints the difference.
6. **"Deploy exited 0" proves nothing.** Two failures were silent in different
   ways (file never reached the server, or reached it and wasn't served). The
   routine now downloads every published dashboard and compares its SHA-256
   with the file it just built.
7. **A figure in the deck must not carry a number.** Screenshots of charts
   froze while the cards next to them updated, so the same slide told two
   different weeks. Every chart in the deck is drawn from data.
8. **A rare failure in a published number is worse than a frequent one.**
   Scrolling a virtualized grid in the Prophix export dialog occasionally
   skipped rows and returned a shorter list without complaint. Lowering the
   step only made it rarer. The fix also requires every window to overlap the
   previous one, and fails loudly otherwise.

## Repository layout

```
dashboard/
  build.py            assembles the HTML from modelo/ + dados/
  demo.py             end-to-end run on the demo data
  modelo/             templates, scripts, embedded Poppins font, logo
  dados/              demo data blocks (fictitious)
  geradores/          spreadsheet → data block generators (need the real sources)
  drh/  nn/  pe/  infra/   tab modules (HR, sales pipeline, strategic plan, infra)
  ppt/                Weekly Report deck (pptxgenjs)
  report/             e-mail briefing (HTML + hand-drawn PNG charts)
  testes/             browser tests and the pixel-diff harness
docs/screenshots/     images in this README
```

Not included: the downloaders, the scheduled tasks, the deployment scripts, the
.NET/Vue migration that was in progress, and anything that points to internal
systems.
