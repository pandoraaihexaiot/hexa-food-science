#!/usr/bin/env python3
"""Renumber a module's reference list to 1..n (keeping order) and rewrite [n] citations.

Usage: python3 renumber_refs.py <module.md>   (edits the file in place)
"""
import re
import sys

path = sys.argv[1]
text = open(path, encoding="utf-8").read()
body, refs = text.split("### References", 1)

old_nums = [int(m.group(1)) for m in re.finditer(r"(?m)^(\d+)\.\s", refs)]
mapping = {old: new for new, old in enumerate(old_nums, 1)}

refs = re.sub(r"(?m)^(\d+)\.\s", lambda m: f"{mapping[int(m.group(1))]}. ", refs)


def fix(m):
    nums = [int(n) for n in m.group(1).split(",")]
    missing = [n for n in nums if n not in mapping]
    if missing:
        raise SystemExit(f"Citation {missing} has no reference entry")
    return "[" + ", ".join(str(mapping[n]) for n in nums) + "]"


body = re.sub(r"\[(\d+(?:\s*,\s*\d+)*)\]", fix, body)
open(path, "w", encoding="utf-8").write(body + "### References" + refs)
changed = {o: n for o, n in mapping.items() if o != n}
print(f"{len(old_nums)} references; renumbered: {changed if changed else 'none'}")
