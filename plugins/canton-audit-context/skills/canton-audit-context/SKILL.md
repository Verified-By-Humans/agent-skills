---
name: canton-audit-context
description: Build audit context for Canton Network code before hunting for bugs in it - Daml templates and choices, Splice services and triggers, Canton participant, sequencer, mediator and topology code, and the BFT orderer. Use when starting an audit, threat model or differential review of anything that mentions Canton, Daml, Splice, the Global Synchronizer, DSO, Super Validators, validators, sequencers, mediators or topology transactions. Produces one prose analysis per function plus a dossier; records authority, visibility, time, threshold and a reproduction vehicle per function. For code that is none of these, use a generic audit-context skill instead.
license: CC-BY-SA-4.0. Derivative of Trail of Bits' audit-context-building; see NOTICE.
compatibility: Any agent that reads SKILL.md and can read files, write files and run Python 3 for the helper scripts. Claude Code additionally gets a parallel workflow and a dedicated analyzer agent.
metadata:
  author: verifiedbyhumans
  version: "0.4.0"
allowed-tools: Read Grep Glob Write Workflow Task
---

# Canton Audit Context

Understanding before verdicts. This skill maps a piece of Canton Network code function by function, writes
one prose analysis per function to disk, and ends with a dossier the hunting phase works from. It never
names a vulnerability, rates severity or proposes a fix; an assumption nothing enforces is written down as
exactly that, with the words `nothing found`, so the hunting phase can list them.

It is a Canton specialisation of Trail of Bits' `audit-context-building`. Three things are Canton-specific:
what counts as an entrypoint, that a callee in another repository is read rather than treated as a black
box, and five extra slots in every record.

## When to use

At the start of a Canton engagement or of a new target inside one: a Daml package, a Splice app, a Canton
module, the orderer. Before a differential review of an upgrade, to build context on the new code once.

Not for code you already hold a dossier for, and not for non-Canton code.

## The procedure, for any agent

Three steps and a final check. Each step's prompt is a template under `references/prompts/`, rendered with
`scripts/render-prompt.py`; each step's output is JSON matching a schema under `assets/schemas/`, checked
with `scripts/validate-record.py`. Run step 2 in a fresh context per function: the prose is long and the
context that will use the dossier must survive.

Before starting, decide the **pin** (the version pair, e.g. `Splice 0.10.4 / Canton 3.7.5`) and the
**roots** (a map from library to checkout path, so calls into Canton from Splice are followed). Run
`scripts/check-roots.py <roots.json>` to confirm the roots exist. Without roots, calls are followed only
inside the checkout that holds the path. Optional inputs: **seeds** (functions to analyze
first), **hypotheses** (statements the dossier must confirm, refute, mark partial or leave open, e.g. from
your threat model) and **parents** (output directories of earlier dossiers to cite instead of re-analyzing).

1. **Orient.** Render `orient` with the path, pin, focus, roots and seeds. Read broadly and shallowly. Return
   modules, actors, state, protocol-version gates, and entrypoints each tagged with a kind: `daml-choice`,
   `daml-create`, `http-route`, `trigger`, `grpc-service`, `topology-mapping`, `console-command`,
   `p2p-frame`, `other`. Rank up to 40 candidates beyond the seeds; seeds are analyzed as given, one each,
   and a ranked candidate that names part of a seed is dropped. Save as `orientation.json`.
2. **Analyze**, one function per fresh context. Render `analyze` with the function, file, why, the
   orientation as context, the roots and the output path `<outDir>/functions/NN-<name>.md`. Write the prose
   per `references/ANALYSIS_FORMAT.md` plus a **Canton slots** section, and the record to
   `<outDir>/records/NN-<name>.json`. The record includes `otherVersions` (is this function identical,
   changed or absent in the other roots) and `reproduction.nearestTest`. The rules that matter most are in
   `references/CANTON_RECORD_FIELDS.md` and the examples in `references/CANTON_WORKED_EXAMPLES.md`.
3. **Synthesize.** Render `synthesize` with the orientation, the records (`--records <outDir>/records`) and the
   hypotheses. It includes every `nothing found` in the records; `scripts/collect-unestablished.py <outDir>`
   also lists those that appear only in the prose. Write `<outDir>/DOSSIER.md` with the twelve numbered
   sections the prompt lists, plus `synthesis.json` and `run.json`.
4. **Check.** Run `scripts/check-run.py <outDir>`. It checks every record against the schema, the pin on
   every file, the five slots, that every seed was analyzed, the twelve sections, that section 6 carries
   every `nothing found`, and that every hypothesis has a status. Fix or re-run anything it fails.

Keep the limit sensible: twelve functions per run by default, forty at most. Large Canton modules are run
per target directory with a focus, not whole.

## With Claude Code

The same three steps run as one parallel workflow:
`/canton-audit-context:canton-audit-context {"path": "...", "focus": "...", "pin": "...", "outDir": "...", "roots": {...}, "seeds": [...], "hypotheses": [...]}`.
It dispatches `canton-audit-context:canton-function-analyzer` per function, retries an agent once when it
returns nothing (a network outage, for instance), and reports what still failed so a resume can finish it.
Runs made with 0.2.x kept records only in the session journal; `scripts/import-journal.py` writes them into
the output directory and `check-run.py --legacy` checks them. The workflow uses the
same schemas as the JSON files here, and prompts equivalent to the templates;
`scripts/export-schemas.mjs --check` confirms the schemas have not drifted. For a single function, dispatch
the analyzer agent directly with the pin and roots in the prompt.

## Documentation server

The plugin registers the public Canton Network documentation server (`canton-docs`,
`https://docs.canton.network/mcp`; tools `search_canton_network_docs` and
`query_docs_filesystem_canton_network_docs`). Use it to check documented intent before calling anything
unintended: runbooks, release notes, default and recommended settings. It documents the latest release, not
the pin. Cite version-sensitive claims from source at the pin, or from a pinned checkout of
`canton-network/cf-docs`. It cannot tell you what a live network runs. On another agent, register the same
URL as a streamable-HTTP MCP server.

## What is different from a generic context pass

1. **Entrypoints have kinds**, and a Daml choice's record carries its controller and the signatories whose
   authority the body runs with. `references/CANTON_DOMAIN_NOTES.md` defines each kind.
2. **A callee in another checkout is `cross-repo-source-available`.** Splice calls Canton; the SV app
   calls the participant admin API; the orderer calls the topology client. Follow the one path the caller
   depends on. Only code absent from every root is adversarial.
3. **Five slots per record.** Authority, visibility, time, threshold, reproduction. An empty slot keeps
   its shape, with `none` and a reason inside.
4. **The dossier has a thresholds table and a time table.** Thresholds derived from one count, read from
   different places; topology read at a snapshot and acted on later; protocol-version gates and which side
   is live.
5. **Every file carries the pin.**

## What comes back, and how to read it

The `nothing found` list and the open questions, as in the generic skill. Plus the hypothesis table: each
statement handed in comes back confirmed or refuted with a citation, partial with each qualification
cited, or open with the file to read next. Where two records disagree, both are quoted; that is a fact about the code.

## Files

- `references/CANTON_DOMAIN_NOTES.md`: ways in, actors, persistent state, black boxes on Canton.
- `references/CANTON_RECORD_FIELDS.md`: the five slots, `otherVersions`, `pin`, call kinds, output files and
  hypothesis statuses.
- `references/CANTON_WORKED_EXAMPLES.md`: a Daml choice and a Scala trigger from the pinned code.
- `references/ANALYSIS_FORMAT.md`: the prose layout (Trail of Bits, unchanged).
- `references/prompts/`: the three prompt templates.
- `assets/schemas/`: orientation, record and synthesis schemas.
- `agents/openai.yaml`: Codex display metadata.
- `LICENSE`, `NOTICE`: CC BY-SA 4.0 and the Trail of Bits attribution.

Scripts, under `scripts/`:

- `check-roots.py`: before a run, confirm every checkout in `roots` exists.
- `render-prompt.py`: fill in a prompt template for one step.
- `validate-record.py`: check one JSON file against its schema.
- `collect-unestablished.py`: list every `nothing found` assumption in a run.
- `check-run.py`: check a whole finished run.
- `import-journal.py`: recover records from Claude Code runs made with 0.2.x.
- `install-skill.sh`: copy or link this skill into another agent's skills directory.
- `export-schemas.mjs`: for maintainers, regenerate the schemas from the workflow. Needs the full plugin; it
  does not work from a copy of this directory alone.
