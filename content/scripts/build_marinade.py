#!/usr/bin/env python3
"""Rebuild the marinade study: every module Markdown under content/marinade/ -> marinade.json.

Modules that have not been written yet are skipped, so the study can be published in stages.
Usage: python3 content/scripts/build_marinade.py   (run from the repository root)
"""
import json, subprocess, sys, pathlib

MODULES = [
    ("module0/module-00-meat-science", "meat-science"),
    ("module1/module-01-methods", "methods"),
    ("module2/module-02-salt-phosphates", "salt-phosphates"),
    ("module3/module-03-binders", "binders"),
    ("module4/module-04-tenderising", "tenderising"),
    ("module5/module-05-flavour", "flavour"),
    ("module6/module-06-colour-browning", "colour-browning"),
    ("module7/module-07-preservation", "preservation"),
    ("module8/module-08-processing", "processing"),
    ("module9/module-09-food-safety", "food-safety"),
    ("module10/module-10-regulation-halal", "regulation-halal"),
    ("module11/module-11-testing-qc", "testing-qc"),
    ("module12/module-12-customer-development", "customer-development"),
]

content = pathlib.Path(__file__).resolve().parent.parent
base = content / "marinade"
combined = []
for stem, mid in MODULES:
    md, js = base / f"{stem}.md", base / f"{stem}.json"
    if not md.exists():
        print(f"--  {mid:22s} not written yet, skipped")
        continue
    r = subprocess.run([sys.executable, str(content / "scripts/md_to_json.py"), str(md), mid, str(js)],
                       capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"FAILED {stem}:\n{r.stdout}\n{r.stderr}")
    data = json.load(open(js, encoding="utf-8"))
    mods = data["modules"] if isinstance(data, dict) and "modules" in data else [data]
    combined.extend(mods)
    print(f"OK  {mid:22s} quiz={len(mods[0]['quiz'])} refs={len(mods[0]['references'])}")

out = content / "marinade.json"
json.dump({"modules": combined}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"Wrote {out} with {len(combined)} modules")
