# HEXA Food Science

Internal R&D ingredient study for HEXA Food. It covers flavour seasonings for dusting, instant noodles and instant sauces in 13 modules (0–12), each with sections A–J and a 10-question quiz.

Hosted on Vercel as the project `hexa-food-science`. Every page and the study data sit behind a team passcode.

## How it works

| Path | What it is |
|---|---|
| `public/` | The static site: `index.html`, `app.js`, `styles.css`, `study.json` (all module content), vendored `marked` and `DOMPurify` |
| `middleware.js` | Vercel Routing Middleware that blocks every request until the visitor enters the passcode. The passcode comes from the `SITE_PASSCODE` environment variable on Vercel and is never stored in this repo. Successful login sets an HttpOnly cookie for 30 days; `/__logout` clears it. |
| `content/` | Master copies of the module Markdown files, per-module JSON, and the scripts that rebuild `study.json` |
| `vercel.json` | Headers (no indexing by search engines; no caching of `study.json`) |

There is no build step. Vercel serves `public/` as the output directory.

## Editing content

1. Edit the module Markdown in `content/moduleN/module-NN-<id>.md` (the master copy).
2. Rebuild and validate:

   ```bash
   npm run build-content
   ```

   This runs `content/scripts/build_study.py`, which validates every module (sections A–J, 10 quiz questions, answers that match their options, table columns, citation numbers) and copies the combined `study.json` into `public/`.
3. Commit and push. Vercel deploys the new version automatically.

See `content/README-data-format.md` for the JSON shape.

## Changing the passcode

In Vercel: Project `hexa-food-science` → Settings → Environment Variables → edit `SITE_PASSCODE` → redeploy. Changing it logs everyone out, because the login cookie is derived from the passcode.

## Features

- Module index with quiz best score and sections read, saved in the visitor's browser only.
- A–J section navigation for each module, with a yellow dot on sections that contain points to verify.
- Highlighted **Verify** and **Verify in trial** notes, and a "Points to verify" page listing all of them with filters.
- Tappable source numbers that show the full reference.
- Full-text search across all modules and quizzes.
- Interactive quizzes with explanations.
- Works on phones; respects dark mode, reduced motion and print.
