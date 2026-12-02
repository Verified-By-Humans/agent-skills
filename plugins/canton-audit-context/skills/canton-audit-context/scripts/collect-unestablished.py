#!/usr/bin/env python3
"""List every assumption recorded as established by nothing, from records and from prose files.

  collect-unestablished.py audit-context/
Reads records.jsonl or records/*.json if present, and greps functions/*.md for 'nothing found'.
Prints one line per hit, the shape the synthesize prompt expects.
"""
import json, re, sys
from pathlib import Path


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "audit-context")
    seen = set()
    records = []
    jl = root / "records.jsonl"
    if jl.exists():
        records += [json.loads(l) for l in jl.read_text().splitlines() if l.strip()]
    for f in sorted((root / "records").glob("*.json")) if (root / "records").exists() else []:
        records.append(json.loads(f.read_text()))
    for r in records:
        for a in r.get("assumptions", []):
            if "nothing found" in (a.get("establishedBy") or "").lower():
                line = f"{r.get('function')}: {a.get('claim')}"
                if line not in seen:
                    seen.add(line); print(line)
    for f in sorted((root / "functions").glob("*.md")) if (root / "functions").exists() else []:
        for n, l in enumerate(f.read_text().splitlines(), 1):
            if re.search(r"nothing found", l, re.I):
                line = f"{f.name}:{n}: {l.strip()}"
                if line not in seen:
                    seen.add(line); print(line)
    if not seen:
        print("(none)")


if __name__ == "__main__":
    main()
