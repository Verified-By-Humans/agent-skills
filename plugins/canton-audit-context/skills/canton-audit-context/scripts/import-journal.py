#!/usr/bin/env python3
"""Write the structured outputs of a Claude Code workflow run into its output directory.

  import-journal.py <journal.jsonl> <outDir>

Runs made before version 0.3.0 kept records only in the session's workflow journal
(~/.claude/projects/<project>/<session>/subagents/workflows/<runId>/journal.jsonl). This writes
orientation.json, records/<stem>.json (stem taken from each record's analysisFile) and synthesis.json so that
check-run.py and collect-unestablished.py work on those runs. Existing files are left alone. Standard library only.
"""
import json, sys
from pathlib import Path


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    journal, out = Path(sys.argv[1]), Path(sys.argv[2])
    if not out.is_dir():
        sys.exit(f"{out} is not a directory")
    latest = {}
    for line in journal.read_text().splitlines():
        if not line.strip():
            continue
        e = json.loads(line)
        if e.get("type") != "result":
            continue
        v = e.get("result") if e.get("result") is not None else e.get("value")
        if not isinstance(v, dict):
            continue
        if "candidates" in v:
            latest["orientation.json"] = v
        elif "hypothesesStatus" in v:
            latest["synthesis.json"] = v
        elif "function" in v:
            stem = Path(v.get("analysisFile") or v["function"]).stem
            latest[f"records/{stem}.json"] = v
    wrote = skipped = 0
    for rel, v in sorted(latest.items()):
        p = out / rel
        if p.exists():
            skipped += 1
            continue
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(v, indent=2) + "\n")
        wrote += 1
        print(f"wrote {p}")
    print(f"{wrote} written, {skipped} already present")


if __name__ == "__main__":
    main()
