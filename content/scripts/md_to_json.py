#!/usr/bin/env python3
"""Convert one HEXA study module (Markdown) into the app JSON shape and validate it.

Usage:
  python3 md_to_json.py <module.md> <module_id> <out.json>

Markdown conventions (one file per module):
  ## Module N: Title
  (intro text)
  ### A. Heading ... ### J. Heading      -> sections (keys A-J)
  "Decision table" heading (### or ####) followed by a Markdown table
      columns: Situation | Choose | Why | Watch out
  "Troubleshooting" heading (### or ####) followed by a Markdown table
      columns: Symptom | Likely cause | Fix
  Inside J: "#### Quiz" then blocks:
      **Q1. question**
      - A) option ...
      **Answer:** B) option text
      **Explanation:** text
  ### References  -> numbered list "1. text"
"""
import json
import re
import sys
from datetime import date

SECTION_RE = re.compile(r"^### ([A-J])\. (.+?)\s*$")
H3_RE = re.compile(r"^### (.+?)\s*$")
TITLE_RE = re.compile(r"^## Module (\d+): (.+?)\s*$")
CITE_RE = re.compile(r"\[(\d+(?:\s*,\s*\d+)*)\]")

DECISION_KEYS = {"situation": "situation", "choose": "choose", "why": "why", "watch out": "watch_out"}
TROUBLE_KEYS = {"symptom": "symptom", "likely cause": "likely_cause", "fix": "fix"}


def split_h3_blocks(lines):
    """Return list of (heading or None, [lines]) split on level-3 headings."""
    blocks, head, buf = [], None, []
    for ln in lines:
        m = H3_RE.match(ln)
        if m and not ln.startswith("####"):
            blocks.append((head, buf))
            head, buf = m.group(1), []
        else:
            buf.append(ln)
    blocks.append((head, buf))
    return blocks


def parse_table_after(lines, start_pred):
    """Find first heading line matching start_pred, then parse the next Markdown table."""
    i = 0
    while i < len(lines) and not start_pred(lines[i]):
        i += 1
    if i == len(lines):
        return None
    rows = []
    j = i + 1
    while j < len(lines) and not lines[j].lstrip().startswith("|"):
        j += 1
    while j < len(lines) and lines[j].lstrip().startswith("|"):
        cells = [c.strip() for c in lines[j].strip().strip("|").split("|")]
        rows.append(cells)
        j += 1
    if len(rows) < 3:
        return None
    header = [h.lower() for h in rows[0]]
    return header, rows[2:]


def rows_to_objects(header, rows, keymap, where):
    keys = []
    for h in header:
        if h not in keymap:
            raise ValueError(f"{where}: unexpected column '{h}' (expected {list(keymap)})")
        keys.append(keymap[h])
    out = []
    for r in rows:
        if len(r) != len(keys):
            raise ValueError(f"{where}: row has {len(r)} cells, expected {len(keys)}: {r}")
        out.append(dict(zip(keys, r)))
    return out


def parse_quiz(text):
    blocks = re.split(r"(?m)^\*\*Q(\d+)\.\s*", text)
    quiz = []
    # blocks: [pre, num, body, num, body...]
    for k in range(1, len(blocks), 2):
        num, body = blocks[k], blocks[k + 1]
        q_end = body.find("**")
        question = body[:q_end].strip()
        opts = re.findall(r"(?m)^- ([A-Z])\) (.+?)\s*$", body)
        ans = re.search(r"(?m)^\*\*Answer:\*\*\s*([A-Z])\)\s*(.+?)\s*$", body)
        exp = re.search(r"(?ms)^\*\*Explanation:\*\*\s*(.+?)\s*(?=^\*\*Q\d+\.|\Z)", body)
        if not (question and opts and ans and exp):
            raise ValueError(f"Quiz Q{num}: could not parse question/options/answer/explanation")
        letters = [o[0] for o in opts]
        options = [o[1] for o in opts]
        a_letter, a_text = ans.group(1), ans.group(2)
        if a_letter not in letters:
            raise ValueError(f"Quiz Q{num}: answer letter {a_letter} not among options")
        idx = letters.index(a_letter)
        if options[idx] != a_text:
            raise ValueError(f"Quiz Q{num}: answer text does not match option {a_letter}:\n  {options[idx]}\n  {a_text}")
        quiz.append({
            "q": question,
            "options": options,
            "answer": options[idx],
            "answer_index": idx,
            "explanation": " ".join(exp.group(1).split()),
        })
    return quiz


def main(md_path, module_id, out_path):
    text = open(md_path, encoding="utf-8").read()
    lines = text.splitlines()

    title_line = next((l for l in lines if TITLE_RE.match(l)), None)
    if not title_line:
        raise ValueError("Missing '## Module N: Title' line")
    num, title = TITLE_RE.match(title_line).groups()
    body = lines[lines.index(title_line) + 1:]

    blocks = split_h3_blocks(body)
    intro = "\n".join(blocks[0][1]).strip().rstrip("-").strip()

    sections, references, decision, trouble = [], [], None, None
    for head, buf in blocks[1:]:
        m = SECTION_RE.match("### " + head)
        md = "\n".join(buf).strip()
        md = re.sub(r"\n-{3,}\s*$", "", md).strip()
        if m:
            key, heading = m.groups()
            if key == "J" and "#### Quiz" in md:
                takeaways, quiz_md = md.split("#### Quiz", 1)
                sections.append({"key": key, "heading": heading, "markdown": takeaways.strip()})
                quiz = parse_quiz(quiz_md)
            else:
                sections.append({"key": key, "heading": heading, "markdown": md})
            # tables nested inside sections (modules 1-12: F and G)
            t = parse_table_after(buf, lambda l: l.startswith("#### Decision table"))
            if t:
                decision = rows_to_objects(*t, DECISION_KEYS, f"section {key} decision table")
            t = parse_table_after(buf, lambda l: l.startswith("#### Troubleshooting"))
            if t:
                trouble = rows_to_objects(*t, TROUBLE_KEYS, f"section {key} troubleshooting")
        elif head.lower().startswith("decision table"):
            t = parse_table_after(["### x"] + buf, lambda l: l.startswith("### x"))
            decision = rows_to_objects(*t, DECISION_KEYS, "decision table")
        elif head.lower().startswith("troubleshooting"):
            t = parse_table_after(["### x"] + buf, lambda l: l.startswith("### x"))
            trouble = rows_to_objects(*t, TROUBLE_KEYS, "troubleshooting")
        elif head.lower().startswith("references"):
            for ln in buf:
                mm = re.match(r"^(\d+)\.\s+(.+)$", ln.strip())
                if mm:
                    references.append({"n": int(mm.group(1)), "text": mm.group(2)})
        else:
            raise ValueError(f"Unexpected level-3 heading: {head}")

    # ---------- validation ----------
    errors, warnings = [], []
    keys = [s["key"] for s in sections]
    if keys != list("ABCDEFGHIJ"):
        errors.append(f"Sections must be A-J in order; got {keys}")
    for s in sections:
        if len(s["markdown"]) < 200:
            errors.append(f"Section {s['key']} looks too short ({len(s['markdown'])} chars)")
    if not decision:
        errors.append("Decision table missing or empty")
    if not trouble:
        errors.append("Troubleshooting table missing or empty")
    if len(quiz) != 10:
        errors.append(f"Quiz must have 10 questions; found {len(quiz)}")
    for i, q in enumerate(quiz, 1):
        if len(q["options"]) < 3:
            errors.append(f"Quiz Q{i} has fewer than 3 options")
    ref_nums = [r["n"] for r in references]
    if ref_nums != list(range(1, len(ref_nums) + 1)):
        errors.append(f"References must be numbered 1..n without gaps; got {ref_nums}")
    body_only = text.split("### References")[0]
    cited = set()
    for m in CITE_RE.finditer(body_only):
        for n in m.group(1).split(","):
            cited.add(int(n))
    missing = sorted(n for n in cited if n not in ref_nums)
    unused = sorted(n for n in ref_nums if n not in cited)
    if missing:
        errors.append(f"Citations with no reference entry: {missing}")
    if unused:
        warnings.append(f"References never cited in text: {unused}")
    verify_count = len(re.findall(r"Verify", body_only))

    module = {
        "id": module_id,
        "number": int(num),
        "title": f"Module {num}: {title}",
        "version": date.today().isoformat(),
        "intro_markdown": intro,
        "sections": sections,
        "decision_table": decision or [],
        "troubleshooting": trouble or [],
        "quiz": quiz,
        "references": references,
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"modules": [module]}, f, ensure_ascii=False, indent=2)

    print(f"Module {num}: {title}")
    print(f"  sections: {len(sections)}  decision rows: {len(decision or [])}  troubleshooting rows: {len(trouble or [])}")
    print(f"  quiz: {len(quiz)}  references: {len(references)}  'Verify' flags: {verify_count}")
    for w in warnings:
        print("  WARNING:", w)
    for e in errors:
        print("  ERROR:", e)
    if errors:
        sys.exit(1)
    print("  OK ->", out_path)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(2)
    main(*sys.argv[1:])
