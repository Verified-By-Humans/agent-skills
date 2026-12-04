#!/usr/bin/env python3
"""Check a record, orientation or synthesis JSON against the bundled schema. Standard library only:
checks required keys, enums and basic types at every level, which is what drift usually breaks.

  validate-record.py record  path/to/record.json
  validate-record.py orientation path/to/orientation.json
  validate-record.py synthesis path/to/synthesis.json
Exit 0 when clean; prints each problem otherwise.
"""
import json, sys
from pathlib import Path

SCHEMAS = Path(__file__).resolve().parent.parent / "assets" / "schemas"
TYPES = {"object": dict, "array": list, "string": str, "number": (int, float), "integer": int, "boolean": bool}


def check(value, schema, path, problems):
    t = schema.get("type")
    if t and not isinstance(value, TYPES[t]):
        problems.append(f"{path}: expected {t}, got {type(value).__name__}")
        return
    if "enum" in schema and value not in schema["enum"]:
        problems.append(f"{path}: {value!r} not in {schema['enum']}")
    if t == "object":
        for req in schema.get("required", []):
            if req not in value:
                problems.append(f"{path}: missing required '{req}'")
        for k, sub in schema.get("properties", {}).items():
            if k in value:
                check(value[k], sub, f"{path}.{k}", problems)
    if t == "array" and "items" in schema:
        for i, item in enumerate(value):
            check(item, schema["items"], f"{path}[{i}]", problems)


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("record", "orientation", "synthesis"):
        sys.exit(__doc__)
    schema = json.loads((SCHEMAS / f"{sys.argv[1]}.schema.json").read_text())
    data = json.loads(Path(sys.argv[2]).read_text())
    problems = []
    check(data, schema, sys.argv[1], problems)
    if sys.argv[1] == "record":
        for slot in ("authority", "visibility", "time", "threshold", "reproduction"):
            if slot in data and data[slot] in ("", [], {}, None):
                problems.append(f"record.{slot}: empty; keep its shape and write 'none' with a reason inside it")
    for p in problems:
        print(p)
    print("ok" if not problems else f"{len(problems)} problem(s)")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
