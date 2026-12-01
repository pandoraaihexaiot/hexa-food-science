#!/usr/bin/env python3
"""Rebuild every module JSON from its Markdown and combine them into study.json.

Usage: python3 scripts/build_study.py   (run from the hexa_study folder)
"""
import json, subprocess, sys, pathlib

MODULES = [
    ("module0/module-00-foundations", "foundations"),
    ("module1/module-01-flavours", "flavours"),
    ("module2/module-02-oleoresins", "oleoresins"),
    ("module3/module-03-extracts", "extracts"),
    ("module4/module-04-yeast-umami", "yeast-umami"),
    ("module5/module-05-smoke", "smoke"),
    ("module6/module-06-food-powders-acids", "food-powders-acids"),
    ("module7/module-07-dehydrated-veg", "dehydrated-veg"),
    ("module8/module-08-base-carriers", "base-carriers"),
    ("module9/module-09-colours", "colours"),
    ("module10/module-10-texture-stability", "texture-stability"),
    ("module11/module-11-oils-fats", "oils-fats"),
    ("module12/module-12-comparison", "comparison"),
]

root = pathlib.Path(__file__).resolve().parent.parent
combined = []
for stem, mid in MODULES:
    md, js = root / f"{stem}.md", root / f"{stem}.json"
    r = subprocess.run([sys.executable, str(root / "scripts/md_to_json.py"), str(md), mid, str(js)],
                       capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"FAILED {stem}:\n{r.stdout}\n{r.stderr}")
    data = json.load(open(js, encoding="utf-8"))
    mods = data["modules"] if isinstance(data, dict) and "modules" in data else [data]
    combined.extend(mods)
    print(f"OK  {mid:20s} quiz={len(mods[0]['quiz'])} refs={len(mods[0]['references'])}")

numbers = [m["number"] for m in combined]
assert numbers == list(range(13)), numbers
out = root / "study.json"
json.dump({"modules": combined}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"Wrote {out} with {len(combined)} modules")
