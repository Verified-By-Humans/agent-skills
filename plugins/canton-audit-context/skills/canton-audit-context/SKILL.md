---
name: canton-audit-context
description: Build audit context for Canton Network code before hunting for bugs in it - Daml templates and choices, Splice services and triggers, Canton participant, sequencer, mediator and topology code, and the BFT orderer. Use when starting an audit, threat model or differential review of anything that mentions Canton, Daml, Splice, the Global Synchronizer, DSO, Super Validators, validators, sequencers, mediators or topology transactions. For code that is none of these, use audit-context-building instead.
allowed-tools: Workflow Task Read Grep Glob
---

# Canton Audit Context

A specialisation of Trail of Bits' `audit-context-building`. Same discipline: understanding, not verdicts;
one subagent per function; prose to disk; a compact record back; `nothing found` wherever the code counts on
something nothing establishes. What changes is what the subagents are told to look for, where they are
allowed to follow a call, and what the record has slots for.

## When to use

At the start of a Canton engagement, or of a new target inside one: a Daml package, a Splice app, a Canton
module, the orderer. Also before a differential review of an upgrade, to build context on the new code once
so the diff is judged against something.

## When not to use

Not for naming vulnerabilities, rating severity or writing reproductions. Not for code you already hold a
dossier for: check `examples/` in the audit kit first. Not for non-Canton code; route that to
`audit-context-building`.

## Do not analyze in this context

Dispatch it. The prose is long and this context has to survive to use it.

- **A directory or more than one function:** run
  `/canton-audit-context:canton-audit-context {"path": "<dir>", "focus": "<what>", "pin": "<pair>"}`.
  It orients with the Canton entrypoint taxonomy, analyzes each function in its own subagent, and writes
  `<outDir>/DOSSIER.md` plus one file per function under `<outDir>/functions/`.
- **One function:** dispatch the `canton-audit-context:canton-function-analyzer` agent at it with the same
  rules (pin, roots) in the prompt.

Arguments the workflow takes, all optional except `path`:

| Argument | Meaning | Default |
|---|---|---|
| `path` | directory to orient over | `.` |
| `focus` | restrict orientation to this and what it calls | whole path |
| `limit` | functions to analyze | budget-derived, at most 40 |
| `outDir` | where prose and dossier land | `audit-context` |
| `pin` | the version pair every file is stamped with, e.g. `Splice 0.10.4 / Canton 3.7.5` | `unpinned` |
| `roots` | map of library or repo to checkout path, so calls are followed across repositories | the audit kit layout |
| `seeds` | candidates to analyze first, e.g. from `checks/` inventories | none |
| `hypotheses` | statements the dossier must confirm, refute or leave open, e.g. chapter 01 section 11 | none |
| `exclude` | glob fragments orientation skips | tests, vendored Canton inside Splice, generated code |

Presets for the audit kit's phase 7 targets are in the README of this plugin. The first run is the topology
processing directory with focus on authorization.

## What is different from the generic skill

1. **Entrypoints have five kinds.** Daml choice (with its controller and whether it is `nonconsuming`),
   HTTP route (with its openapi tag and auth scheme), automation trigger (with the party it acts as), gRPC
   service (admin, sequencer, ledger), topology mapping (with its required authorizers). Orientation names
   the kind of every entrypoint. `resources/CANTON_DOMAIN_NOTES.md` defines each.
2. **A callee in another repository is not a black box.** Splice calls Canton; the SV app calls the
   participant admin API; the orderer calls the topology client. When `roots` names the checkout for that
   library at the pinned version, the analyzer reads it and records the call as
   `cross-repo-source-available`. Only code that is genuinely absent is adversarial.
3. **Four more slots in the record.** Authority (which parties act, and whether the body carries a stronger
   party's authority), visibility (which inputs are disclosed contracts or Scan-supplied context), time
   (effective time, ledger time, protocol-version gates), threshold (which n and f the function relies on
   and where that number comes from). `resources/CANTON_RECORD_FIELDS.md` defines them.
4. **A reproduction vehicle per record.** Daml Script, integration test, BFT simulation, LocalNet, or none.
   Daml Script checks authority and visibility only; a claim about confirmation, ordering or topology needs
   one of the others.
5. **A dossier shaped like the threat model.** Thresholds derived from one number, effective-time and
   protocol-version windows, and the status of every hypothesis handed in.
6. **Every file carries the pin.** Findings state which pair they were read on; the records must too.

## What comes back, and how to read it

The same as the generic skill: the index, the `nothing found` assumptions, the open questions. Plus the
hypothesis table: each line of chapter 01 section 11 that went in comes back confirmed with a citation,
refuted with a citation, or open with the name of the file to read next.

## Resources

- `resources/CANTON_DOMAIN_NOTES.md`: ways in, actors, persistent state and black boxes on Canton.
- `resources/CANTON_RECORD_FIELDS.md`: the four added record fields and the reproduction slot.
- `resources/CANTON_WORKED_EXAMPLES.md`: a Daml choice and a Scala trigger, from the pinned code.
- The generic format still applies: `audit-context-building`'s `ANALYSIS_FORMAT.md` for the prose layout.
