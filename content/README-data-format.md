# HEXA R&D Ingredient Study — data format for the web app

The study has 13 modules (0–12). Each module is delivered as two files, and all modules are also combined into one file, `study.json`:

- `module-NN-<id>.md` — the readable Markdown (master copy; edit this one).
- `module-NN-<id>.json` — generated from the Markdown by `scripts/md_to_json.py`. Do not edit by hand; re-run the script after any Markdown change.

## JSON shape

```json
{
  "modules": [
    {
      "id": "foundations",
      "number": 0,
      "title": "Module 0: Foundations and Methods",
      "version": "2026-12-01",
      "intro_markdown": "…",
      "sections": [
        { "key": "A", "heading": "…", "markdown": "…" }
      ],
      "decision_table": [
        { "situation": "…", "choose": "…", "why": "…", "watch_out": "…" }
      ],
      "troubleshooting": [
        { "symptom": "…", "likely_cause": "…", "fix": "…" }
      ],
      "quiz": [
        {
          "q": "…",
          "options": ["…", "…", "…", "…"],
          "answer": "exact text of the correct option",
          "answer_index": 2,
          "explanation": "…"
        }
      ],
      "references": [ { "n": 1, "text": "…" } ]
    }
  ]
}
```

### Notes

- Fields requested in the original brief: `id`, `title`, `sections` (`key`, `heading`, `markdown`), `decision_table`, `troubleshooting`, `quiz` (`q`, `options`, `answer`, `explanation`).
- Added fields: `number`, `version`, `intro_markdown`, `answer_index` (0-based; easier than matching text), `references` (citations in the text appear as `[n]`).
- `options` have no "A)" prefixes, so the app can shuffle them. `answer` is the exact option text.
- Sections always use keys A–J. Module 0 (Foundations) and Module 12 (Comparison) use their own headings under those keys; Modules 1–11 use the standard headings from the brief.
- Module 0 keeps its decision table and troubleshooting table only in the structured arrays (they sit outside A–J in the Markdown). In Modules 1–12 the tables also appear inside section F (decision table) and section G (troubleshooting) markdown, as the brief asks; the app can render either.
- Section J's `markdown` holds the key takeaways only; the quiz is in `quiz`.
- "Verify in trial" / "Verify" markers are plain bold text in the markdown; the app can highlight them by searching for "Verify".

## Module list

| No. | id | File stem |
|---|---|---|
| 0 | foundations | module0/module-00-foundations |
| 1 | flavours | module1/module-01-flavours |
| 2 | oleoresins | module2/module-02-oleoresins |
| 3 | extracts | module3/module-03-extracts |
| 4 | yeast-umami | module4/module-04-yeast-umami |
| 5 | smoke | module5/module-05-smoke |
| 6 | food-powders-acids | module6/module-06-food-powders-acids |
| 7 | dehydrated-veg | module7/module-07-dehydrated-veg |
| 8 | base-carriers | module8/module-08-base-carriers |
| 9 | colours | module9/module-09-colours |
| 10 | texture-stability | module10/module-10-texture-stability |
| 11 | oils-fats | module11/module-11-oils-fats |
| 12 | comparison | module12/module-12-comparison |

## Rebuilding

```bash
python3 scripts/md_to_json.py module0/module-00-foundations.md foundations module0/module-00-foundations.json
```

To rebuild every module and the combined `study.json` in one step:

```bash
python3 scripts/build_study.py
```

`study.json` has the same shape as a single-module file, with all 13 modules in the `modules` array in order 0–12. A Vercel app can import it directly (for example from `public/` or as a JSON import) and route by `id`.

The script stops with an error if sections A–J are missing, the quiz does not have 10 questions, an answer does not match its option, a table has the wrong columns, or a citation number has no reference entry.
