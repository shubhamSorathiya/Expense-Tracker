# Getting Paisa Track onto your phone

All of these are free, permanently, with no card and no server bill — the app
has no backend to pay for. Your data stays in the browser's own SQLite
database on the phone; nothing is uploaded anywhere, whichever host you pick.

You need **HTTPS** for a phone to let you install a web app, which is why
opening a file off the SD card doesn't work. Every option below gives you
HTTPS automatically.

---

## Option A — Netlify Drop (fastest, ~2 minutes, no setup)

Best if you just want it on your phone today.

1. On a computer, go to **https://app.netlify.com/drop**
2. Drag the **`paisa-track-dist.zip`** file onto the page (or drag the `dist`
   folder itself).
3. It gives you a URL like `https://silly-name-12345.netlify.app`.
4. Open that URL on your phone and install it (see *Installing* below).

Free tier covers this comfortably. Sign up with GitHub/email afterwards to
keep the URL permanently and rename it to something like
`paisa-track-shubham.netlify.app` — otherwise the random link expires.

To publish a new version later, drag the new `dist` folder again.

---

## Option B — GitHub Pages (best long-term, free forever)

Best if you want to keep changing the app. Push once, and every later change
deploys itself.

1. Create a new repository on GitHub, e.g. `paisa-track`. Public or private
   both work — Pages is free for public repos, and for private repos on any
   paid plan.
2. From the unzipped source folder:

   ```bash
   git init
   git add .
   git commit -m "Paisa Track"
   git branch -M main
   git remote add origin https://github.com/<your-username>/paisa-track.git
   git push -u origin main
   ```

3. In the repo: **Settings → Pages → Build and deployment → Source:
   "GitHub Actions"**.
4. The included workflow (`.github/workflows/deploy.yml`) runs the tests,
   builds, and publishes. Watch it under the **Actions** tab.
5. Your app lands at `https://<your-username>.github.io/paisa-track/`.

After that, every `git push` to `main` redeploys automatically.

> This works from a sub-folder (`/paisa-track/`) with no extra configuration:
> the build uses relative asset paths and hash-based routing, so there are no
> rewrite rules to add and no base path to edit. This was tested, including
> the service worker and offline mode, from exactly that sub-path.

---

## Option C — Cloudflare Pages or Vercel

Both free, both fine. Connect the GitHub repo from step B and use:

| Setting          | Value           |
| ---------------- | --------------- |
| Build command    | `npm run build` |
| Output directory | `dist`          |
| Node version     | `22`            |

No other configuration is needed.

---

## Installing it on the phone

Once you have the URL:

**Android (Chrome)**
Open the URL → menu **⋮** → **Install app** (or *Add to Home screen*).
Chrome may also show an install banner on its own.

**iPhone / iPad (must be Safari — Chrome on iOS cannot install web apps)**
Open the URL → **Share** → **Add to Home Screen**.

You get a real icon on the home screen, it opens full-screen with no browser
chrome, and it works with no signal at all.

---

## Things worth knowing

**Your data lives on the device, in that browser.** It is not in the cloud.
That means:

- Clearing the browser's site data, or uninstalling the app on iOS, erases it.
  Use **Settings → Export backup** now and then — it downloads a real
  `.sqlite` file you can keep in Drive, and **Restore from backup** reads it
  straight back. That file also opens in any SQLite tool if you ever want to
  query it yourself.
- Two devices do **not** sync. Export on one, restore on the other.
- iOS can evict storage for web apps you haven't opened in a long while.
  Opening it regularly prevents this; a backup makes it a non-event.

**Updating.** The service worker caches the app for offline use, so after you
deploy a new version a phone may keep showing the old one until it is
reopened. Fully closing and reopening the app picks up the update.

**Don't use "Private"/"Incognito" mode** — it blocks the local database, and
the app will tell you so rather than silently losing writes.
