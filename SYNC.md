# Backing up to Google Sheets

The app keeps your records in a SQLite database inside the browser. That is
fast and works offline, but it is wiped if you clear the browser's **“Cookies
and other site data”** — note that is a different checkbox from browsing
history, and it is the one that erases the app.

Connecting a Google Sheet fixes that. The Sheet becomes a mirror: every change
is pushed to it within seconds, and a wiped or brand-new device pulls
everything back.

There is **no Google Cloud project, no OAuth consent screen and no API key**.
The app talks to a small script running inside your own Sheet.

---

## Setup (about five minutes, once)

**1. Make a Sheet.** Open <https://sheets.new> and name it, e.g. “Paisa Track
data”. Leave it empty — the script creates its own tabs.

**2. Add the script.** In that Sheet: `Extensions → Apps Script`. Delete
whatever is in the editor and paste in `google-apps-script/Code.gs` from this
repo, then save. The app's own setup screen has a **Copy the script** button
that pastes it with your secret already filled in, which is easier than doing
it by hand.

**3. Deploy it.** `Deploy → New deployment → Web app`:

| Setting         | Value    |
| --------------- | -------- |
| Execute as      | **Me**   |
| Who has access  | **Anyone** |

Google asks you to authorise it once and warns that the app is unverified —
that is because you wrote it. Choose **Advanced → Go to … (unsafe)**.

Copy the deployment URL. It ends in `/exec`.

**4. Connect.** In the app: the cloud icon in the header (or
`Settings → Google Sheets backup`). Paste the URL and the secret, then
**Test and connect**. Nothing is saved until the Sheet actually answers.

---

## Restoring after losing your data

Install the app, open the backup screen, paste the **same URL and secret**.
Everything comes back. That is the whole recovery procedure.

The same steps on a second device give you two devices sharing one ledger.

---

## What the Sheet looks like

Two tabs. Columns A–H are for you — sort, filter, chart, or `SUM` them. The
`amount` column is signed (cash out is negative), so summing it gives the net.
The hidden underscore-prefixed columns after them are the exact values the app
reads back.

**The app owns these rows.** It writes to the Sheet and reads its own rows
back; it does not import rows you type by hand. Treat it as a readable backup
rather than an input form.

---

## How syncing behaves

- **Local first.** SQLite on the device stays the source of truth, so the app
  is instant and still works with no signal.
- **Automatic.** Every change queues a sync about a second and a half later,
  and the app also syncs when it opens and when the network returns.
- **Offline.** Changes are marked unsent and go up when you are back online.
  The header icon shows what is waiting.
- **Conflicts.** If the same record is edited on two devices, the most recent
  edit wins. A delete beats an older edit, and an edit beats an older delete.
- **Deletes travel.** Deleting on one device deletes on the others. A deleted
  row is marked `deleted` in the Sheet rather than removed, so you can see
  what went and when.
- **Clocks.** "Most recent" uses each device's own clock, so a device whose
  clock is badly wrong can win a conflict it should have lost. Not a concern
  for one person with normal devices.

---

## Security, honestly

The deployment URL plus the secret together let anyone read and write that
Sheet. The URL is not guessable, and the secret is checked on every request —
but **don't paste the URL anywhere public**. If you ever need to revoke it:
in Apps Script, `Deploy → Manage deployments → Archive`, then deploy again for
a fresh URL, or just change `SECRET` and reconnect.

Nothing goes anywhere except your own Google account. There is no server in
between and no account to create with anyone else.
