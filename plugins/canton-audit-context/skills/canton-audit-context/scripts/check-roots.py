#!/usr/bin/env python3
"""Verify that every root a run will follow calls into actually exists, and report what each is.

  check-roots.py [roots.json]
Without an argument, checks the audit kit's default layout relative to the current directory.
"""
import json, subprocess, sys
from pathlib import Path

DEFAULT = {
    "canton 3.7.5 (steady state)": "canton-3.7.5/community",
    "splice 0.10.4 (steady state)": "splice-0.10.4",
    "canton 3.6.1 (upgrade pair)": "canton/community",
    "splice 0.9.1 (upgrade pair)": "splice-0.9.1",
}


def describe(path):
    p = Path(path)
    probe = p if (p / ".git").exists() or (p.parent / ".git").exists() else p
    try:
        out = subprocess.run(["git", "-C", str(probe), "describe", "--tags", "--always"], capture_output=True, text=True, timeout=10)
        return out.stdout.strip() or out.stderr.strip()
    except Exception as e:  # noqa: BLE001
        return f"({e})"


def main():
    roots = json.loads(Path(sys.argv[1]).read_text()) if len(sys.argv) > 1 else DEFAULT
    missing = 0
    for label, path in roots.items():
        for part in [s.strip() for s in path.split(",")]:
            ok = Path(part).exists()
            missing += 0 if ok else 1
            print(f"{'ok  ' if ok else 'MISS'} {label}: {part}" + (f"  [{describe(part)}]" if ok else ""))
    sys.exit(1 if missing else 0)


if __name__ == "__main__":
    main()
