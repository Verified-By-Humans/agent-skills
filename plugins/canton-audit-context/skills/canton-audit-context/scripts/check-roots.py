#!/usr/bin/env python3
"""Verify that every root a run will follow calls into actually exists, and report what each is.

  check-roots.py <roots.json>
The file maps a label to a checkout path, e.g. {"canton 3.7.5": "canton/community", "splice 0.10.4": "splice"}.
"""
import json, subprocess, sys
from pathlib import Path


def describe(path):
    try:
        out = subprocess.run(["git", "-C", path, "describe", "--tags", "--always"], capture_output=True, text=True, timeout=10)
        return out.stdout.strip() or out.stderr.strip()
    except Exception as e:  # noqa: BLE001
        return f"({e})"


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    roots = json.loads(Path(sys.argv[1]).read_text())
    missing = 0
    for label, path in roots.items():
        for part in [s.strip() for s in path.split(",")]:
            ok = Path(part).exists()
            missing += 0 if ok else 1
            print(f"{'ok  ' if ok else 'MISS'} {label}: {part}" + (f"  [{describe(part)}]" if ok else ""))
    sys.exit(1 if missing else 0)


if __name__ == "__main__":
    main()
