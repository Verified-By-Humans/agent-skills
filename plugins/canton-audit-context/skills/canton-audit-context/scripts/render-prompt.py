#!/usr/bin/env python3
"""Render one of the prompt templates for an agent that has no workflow runner.

Examples:
  render-prompt.py orient --path canton-3.7.5/community/base/.../topology/processing \
      --pin "Splice 0.10.4 / Canton 3.7.5" --focus "authorization" --roots roots.json --seeds seeds.json
  render-prompt.py analyze --path <root> --pin <pin> --function X --file f.scala --why "..." \
      --context orientation.json --analysis-file audit-context/functions/01-X.md --roots roots.json
  render-prompt.py synthesize --path <root> --pin <pin> --out-dir audit-context \
      --orientation orientation.json --records records.jsonl --hypotheses hypotheses.txt

Standard library only. Prints the prompt to stdout.
"""
import argparse, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROMPTS = HERE.parent / "references" / "prompts"

PURE_CONTEXT = (
    "This is context building, not vulnerability hunting. Describe structure, invariants, and\n"
    "assumptions. Do not name vulnerabilities, propose fixes, write exploits, or assign severity. An unenforced\n"
    "assumption is recorded as an unenforced assumption, not as a bug."
)

DEFAULT_ROOTS = {
    "canton 3.7.5 (steady state)": "canton-3.7.5/community",
    "splice 0.10.4 (steady state)": "splice-0.10.4",
    "canton 3.6.1 (upgrade pair)": "canton/community",
    "splice 0.9.1 (upgrade pair)": "splice-0.9.1",
    "kit checks and examples": "checks, examples",
}
DEFAULT_EXCLUDE = [
    "**/src/test/**", "**/*-test/**", "splice*/canton/**", "splice*/canton-fork/**",
    "**/*Grpc.scala", "**/openapi-ts-client/**", "**/target/**", "**/node_modules/**", "**/.daml/**",
]


def load_json(path):
    return json.loads(Path(path).read_text()) if path else None


def load_records(path):
    if not path:
        return []
    text = Path(path).read_text().strip()
    if not text:
        return []
    if text.startswith("["):
        return json.loads(text)
    return [json.loads(line) for line in text.splitlines() if line.strip()]


def bullets(items):
    return "\n".join(f"- {i}" for i in items)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("template", choices=["orient", "analyze", "synthesize"])
    ap.add_argument("--path", default=".")
    ap.add_argument("--pin", default="unpinned")
    ap.add_argument("--focus")
    ap.add_argument("--roots", help="JSON file mapping label -> checkout path (default: audit kit layout)")
    ap.add_argument("--exclude", help="JSON file with a list of glob fragments to skip")
    ap.add_argument("--seeds", help="JSON file with seed candidates [{name,file,why}]")
    ap.add_argument("--function"); ap.add_argument("--file"); ap.add_argument("--why", default="")
    ap.add_argument("--context", help="orientation JSON (for analyze)")
    ap.add_argument("--analysis-file")
    ap.add_argument("--out-dir", default="audit-context")
    ap.add_argument("--orientation", help="orientation JSON (for synthesize)")
    ap.add_argument("--records", help="records as a JSON array or JSONL (for synthesize)")
    ap.add_argument("--hypotheses", help="text file, one hypothesis per line")
    a = ap.parse_args()

    roots = load_json(a.roots) or DEFAULT_ROOTS
    exclude = load_json(a.exclude) or DEFAULT_EXCLUDE
    seeds = load_json(a.seeds) or []
    tpl = (PROMPTS / f"{a.template}.md").read_text()

    values = {
        "path": a.path, "pin": a.pin, "out_dir": a.out_dir, "pure_context": PURE_CONTEXT,
        "scope_line": f"Restrict the scan to {a.focus} and anything it calls." if a.focus else "Cover the whole path.",
        "exclude": bullets(exclude),
        "roots": "\n".join(f"- {k}: {v}" for k, v in roots.items()),
        "seeds": ("Seed candidates, to be analyzed first and in this order unless orientation finds one does not exist:\n"
                  + json.dumps(seeds)) if seeds else "No seed candidates were given.",
    }
    if a.template == "analyze":
        missing = [n for n in ("function", "file", "analysis_file") if not getattr(a, n)]
        if missing:
            sys.exit(f"analyze needs --{', --'.join(m.replace('_', '-') for m in missing)}")
        ctx = load_json(a.context) or {}
        ctx = {k: ctx.get(k) for k in ("pin", "language", "actors", "entrypoints", "state", "protocolVersionGates")}
        ctx["pin"] = ctx.get("pin") or a.pin
        values.update({"function": a.function, "file": a.file, "why": a.why,
                       "context": json.dumps(ctx), "analysis_file": a.analysis_file})
    if a.template == "synthesize":
        orientation = load_json(a.orientation) or {}
        records = load_records(a.records)
        hyps = [h.strip() for h in Path(a.hypotheses).read_text().splitlines() if h.strip()] if a.hypotheses else []
        unest = [f"{r.get('function')}: {x.get('claim')}" for r in records
                 for x in r.get("assumptions", []) if "nothing found" in (x.get("establishedBy") or "").lower()]
        values.update({
            "orientation": json.dumps({k: orientation.get(k) for k in ("modules", "actors", "entrypoints", "state", "protocolVersionGates")}),
            "records": json.dumps(records),
            "hypotheses": "\n".join(f"{i+1}. {h}" for i, h in enumerate(hyps)) or "(none given)",
            "unestablished": "\n".join(unest) or "(none)",
        })

    out = tpl
    for k, v in values.items():
        out = out.replace("{{" + k + "}}", v)
    leftover = [t for t in ("{{",) if t in out]
    if leftover:
        sys.exit("unfilled placeholder in template: " + out[out.index("{{"):out.index("}}") + 2])
    sys.stdout.write(out)


if __name__ == "__main__":
    main()
