#!/usr/bin/env python3
"""Check a finished run's output directory before trusting it.

  check-run.py <outDir> [--pin "Splice 0.10.4 / Canton 3.7.5"] [--legacy]

Reads run.json, orientation.json, records/*.json (or records.jsonl), synthesis.json, DOSSIER.md and
functions/*.md. Prints one line per check as PASS, WARN or FAIL, and exits 1 if anything failed.
Standard library only. Works on output from the Claude Code workflow and from the manual procedure.
--legacy reports fields added in 0.3.0 (otherVersions, nearestTest, qualifications) and notes appended to a
record's pin as WARN instead of FAIL, for runs made with 0.2.x and imported with import-journal.py.
"""
import importlib.util, json, re, sys
from pathlib import Path

sys.dont_write_bytecode = True  # keep __pycache__ out of the skill directory
HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("validate_record", HERE / "validate-record.py")
_vr = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_vr)

SLOTS = ("authority", "visibility", "time", "threshold", "reproduction")
NEW_IN_030 = ("otherVersions", "nearestTest", "qualifications")
results = []
LEGACY = False


def split_legacy(probs):
    """In legacy mode, separate problems that only concern fields added in 0.3.0."""
    if not LEGACY:
        return probs, []
    new = [p for p in probs if any(f in p for f in NEW_IN_030)]
    return [p for p in probs if p not in new], new


def report(level, what, detail=""):
    results.append(level)
    print(f"{level:4}  {what}" + (f": {detail}" if detail else ""))


def load_json(p):
    try:
        return json.loads(p.read_text())
    except FileNotFoundError:
        return None
    except json.JSONDecodeError as e:
        report("FAIL", f"{p.name} is not valid JSON", str(e))
        return None


def load_records(out):
    recs = []
    d = out / "records"
    if d.is_dir():
        for f in sorted(d.glob("*.json")):
            r = load_json(f)
            if r is not None:
                recs.append((f.name, r))
    jl = out / "records.jsonl"
    if jl.exists():
        for n, line in enumerate(jl.read_text().splitlines(), 1):
            if line.strip():
                recs.append((f"records.jsonl:{n}", json.loads(line)))
    return recs


def empty(v):
    return v in (None, "", [], {})


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith("-"):
        sys.exit(__doc__)
    global LEGACY
    LEGACY = "--legacy" in args
    out = Path(args[0])
    pin_arg = args[args.index("--pin") + 1] if "--pin" in args else None
    schemas = HERE.parent / "assets" / "schemas"

    run = load_json(out / "run.json")
    if run is None:
        report("WARN", "run.json missing", "seed, failure and hypothesis checks are skipped")
        run = {}
    pin = pin_arg or run.get("pin")

    orientation = load_json(out / "orientation.json")
    if orientation is None:
        report("WARN", "orientation.json missing")
    else:
        probs = []
        _vr.check(orientation, json.loads((schemas / "orientation.schema.json").read_text()), "orientation", probs)
        report("FAIL" if probs else "PASS", "orientation matches schema", "; ".join(probs[:3]))

    records = load_records(out)
    if not records:
        report("FAIL", "no records found", f"expected {out}/records/*.json or records.jsonl")
    record_schema = json.loads((schemas / "record.schema.json").read_text())
    if pin is None and records:
        pin = records[0][1].get("pin")
    for name, r in records:
        label = f"record {name}"
        probs = []
        _vr.check(r, record_schema, "record", probs)
        probs, legacy = split_legacy(probs)
        if probs:
            report("FAIL", f"{label} matches schema", "; ".join(probs[:3]))
        if legacy:
            report("WARN", f"{label} lacks 0.3.0 fields", "; ".join(legacy[:3]))
        empties = [s for s in SLOTS if empty(r.get(s))]
        if empties:
            report("FAIL", f"{label} Canton slots", f"empty: {', '.join(empties)}; write 'none' with a reason")
        pin_bad = bool(pin and r.get("pin") != pin)
        if pin_bad:
            noted = LEGACY and str(r.get("pin", "")).startswith(pin)
            report("WARN" if noted else "FAIL", f"{label} pin", f"{r.get('pin')!r} != {pin!r}")
        kinds = {}
        for c in r.get("calls", []):
            kinds[c.get("kind")] = kinds.get(c.get("kind"), 0) + 1
        nt = (r.get("reproduction") or {}).get("nearestTest", "")
        ov = r.get("otherVersions")
        notes = [f"calls {kinds or 'none'}", f"nearestTest {'set' if nt and not nt.lower().startswith('none') else 'none found'}",
                 f"otherVersions {', '.join(o.get('status', '?') for o in ov) if ov else 'empty'}"]
        if not probs and not empties and not pin_bad:
            report("PASS", label, "; ".join(notes))
        analysis = r.get("analysisFile")
        if analysis:
            p = Path(analysis)
            p = p if p.is_absolute() or p.exists() else out / "functions" / p.name
            if not p.exists():
                report("FAIL", f"{label} prose file", f"{analysis} not found")
            elif pin and not p.read_text().lstrip().startswith(f"Pin: {pin}"):
                first = p.read_text().lstrip().splitlines()[0][:80] if p.read_text().strip() else ""
                report("WARN", f"{label} prose first line", f"expected 'Pin: {pin}', got {first!r}")

    if run.get("selected"):
        seeds = [s for s in run["selected"] if s.get("seed")]
        missing = run.get("seedsMissing", [])
        given = [s.get("name") for s in run.get("seeds", [])]
        dropped = [g for g in given if g not in [s["name"] for s in seeds] and g not in missing]
        report("FAIL" if dropped else "PASS", "every seed selected", f"dropped: {dropped}" if dropped else f"{len(seeds)} seed(s)")
        not_done = [s["name"] for s in run["selected"] if not s.get("analyzed")]
        report("FAIL" if not_done else "PASS", "every selected function analyzed", f"failed: {not_done}" if not_done else f"{len(run['selected'])} analyzed")
        if len(records) != sum(1 for s in run["selected"] if s.get("analyzed")):
            report("WARN", "record files vs manifest", f"{len(records)} record file(s), {sum(1 for s in run['selected'] if s.get('analyzed'))} analyzed in run.json")

    dossier = out / "DOSSIER.md"
    if not dossier.exists():
        report("FAIL", "DOSSIER.md missing")
    else:
        text = dossier.read_text()
        first = text.lstrip().splitlines()[0] if text.strip() else ""
        if pin:
            report("PASS" if first.startswith(f"Pin: {pin}") else "WARN", "dossier first line is the pin", "" if first.startswith(f"Pin: {pin}") else repr(first[:80]))
        # top-level numbered headings only: "## 3. Title", not "### 1. Item" or "### 3.1 Title"
        nums = [int(m) for m in re.findall(r"^##\s*(\d+)\.(?!\d)", text, re.M)]
        top = [n for n in nums if 1 <= n <= 12]
        ok = top[:12] == list(range(1, 13))
        report("PASS" if ok else "FAIL", "dossier has sections 1-12 in order", "" if ok else f"found {top}")
        m = re.search(r"^##\s*6\.(?!\d).*?$(.*?)^##\s*7\.(?!\d)", text, re.M | re.S)
        carried = len(re.findall(r"^\s*(?:###\s*)?(?:\d+\.|-)\s", m.group(1), re.M)) if m else 0
        unest = sum(1 for _, r in records for a in r.get("assumptions", []) if "nothing found" in (a.get("establishedBy") or "").lower())
        lvl = "PASS" if carried >= unest else "WARN"
        report(lvl, "section 6 carries every unestablished assumption", f"{carried} item(s) for {unest} 'nothing found' in records")

    synth = load_json(out / "synthesis.json")
    if synth is None:
        report("WARN", "synthesis.json missing")
    else:
        probs = []
        _vr.check(synth, json.loads((schemas / "synthesis.schema.json").read_text()), "synthesis", probs)
        probs, legacy = split_legacy(probs)
        report("FAIL" if probs else "PASS", "synthesis matches schema", "; ".join(probs[:3]))
        if legacy:
            report("WARN", "synthesis lacks 0.3.0 fields", f"{len(legacy)} hypothesis status(es) without qualifications")
        hs = synth.get("hypothesesStatus", [])
        if run.get("hypotheses") is not None:
            want = len(run["hypotheses"])
            report("PASS" if len(hs) == want else "FAIL", "every hypothesis has a status", f"{len(hs)} of {want}")
        for h in hs:
            if h.get("status") in ("open", "partial") and not h.get("nextFile"):
                report("WARN", "open or partial hypothesis without nextFile", h.get("hypothesis", "")[:70])
        counts = {}
        for h in hs:
            counts[h.get("status")] = counts.get(h.get("status"), 0) + 1
        if hs:
            print(f"      hypotheses: {counts}; thresholds: {len(synth.get('thresholds', []))}; unresolved: {len(synth.get('unresolved', []))}")

    fails = results.count("FAIL")
    print(f"\n{results.count('PASS')} pass, {results.count('WARN')} warn, {fails} fail")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
