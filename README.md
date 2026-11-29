# Paisa Track

An offline-first expense tracker. React + TypeScript PWA, with a real SQLite
database running in the browser.

## Running it

```bash
npm install
npm run dev        # dev server
npm run build      # production build -> dist/
npm run test       # 83 unit + integration tests
npm run typecheck  # strict TypeScript, no implicit any, no unused
```

## Deploying it

See **DEPLOY.md**. Short version: drag `dist/` onto
[Netlify Drop](https://app.netlify.com/drop) for an instant free URL, or push
this repo to GitHub and switch on Pages — the included workflow builds, tests
and publishes on every push. Both are free with no backend to pay for.

The build uses relative asset paths and hash routing, so it runs from a
sub-folder (`/repo-name/`) with no rewrite rules and no base-path change.

## Architecture

```
src/
  db/            SQLite engine (WASM), versioned migrations, IndexedDB persistence
  domain/        Pure logic: money, calendar periods, types, icons, seed data
  data/          Repository layer — every query the app makes
  store/         Zustand: database handle, filters, sheets, theme, toasts
  components/    Design system, charts, shared record/money components
  features/      One folder per screen
  hooks/ lib/    Small utilities
```

The layers only point downwards: `features` → `store` → `data` → `db` → `domain`.
Nothing in `domain` imports React, which is why it is all directly testable.

### Money

Amounts are stored as an **integer count of the currency's minor unit** (paise),
never a float. `0.1 + 0.2` is exactly `0.30` here, and a ten-thousand-row ledger
sums without drift. Both are asserted in `src/domain/money.test.ts`.

### The database

Real SQLite compiled to WebAssembly, with foreign keys on, `CHECK` constraints,
three indexes, and `PRAGMA user_version` migrations. The byte image lives in
IndexedDB and is flushed after every write plus on `pagehide`.

Settings → *Export backup* downloads a `.sqlite` file you can open in any SQLite
tool and query directly.

### Why the filter is one object

`buildWhere()` in `src/data/repo.ts` is the single predicate behind both the
record list and the overview totals. They are read from one snapshot in one
pass, so the headline figure and the list beneath it cannot describe different
slices of the ledger — which is the bug this app was built to fix.

### Charts

Hand-drawn SVG, no chart library. One y-axis, never two. Thin marks with
rounded data-ends anchored to the baseline, a 2px surface gap between paired
bars, hairline grid. The categorical ramp is validated for colour-vision
deficiency separation and surface contrast in **both** themes; `cat-8` (red) is
deliberately never assigned, because it would read as cash-out status rather
than identity. Past six collections the tail folds into "Other" rather than
inventing a seventh hue.

### Theme

`data-theme` on `<html>` is set by an inline script before first paint, so there
is no flash. `system` follows the OS live.
