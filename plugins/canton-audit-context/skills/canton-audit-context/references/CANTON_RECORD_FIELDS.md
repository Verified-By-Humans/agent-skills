# Canton Record Fields

The generic record has invariants, assumptions, calls, callers, shared state and open questions. The Canton
record adds five slots, plus `otherVersions` and `pin`. All are required. When
a slot is genuinely empty, keep its shape and write `none` with a reason inside it, for example
`"threshold": { "dependsOn": "none", "source": "pure function, reads no count" }`.

## `authority`

```json
{ "actingParties": ["sv"], "carriesAuthorityOf": ["dso"], "evidence": "L743 controller sv; template signatory dso" }
```

- `actingParties`: who must authorize the call. For a Daml choice, the controllers. For a trigger, the party
  the app submits as. For an HTTP route, the party the extractor binds the token to. For a Canton service,
  the member role the interceptor requires.
- `carriesAuthorityOf`: parties whose authority the body runs with beyond the actors. For a choice, the
  template's signatories. For a trigger that exercises a DSO-signed choice, `dso`. For a topology proposal,
  the namespace it is signed under.
- `evidence`: the lines.

The question this answers for the hunting pass: can an actor with less authority make this function do
something with more.

## `visibility`

A list of inputs that arrive by disclosure or from an off-ledger context source rather than from the
caller's own view, each with what checks it:

```json
["nodeStateCid: fetched with fetchAndArchive (ForSvNode dso sv svName), L754", "sequencer list: from Scan /v0/dso-sequencers, bounded by read threshold f+1"]
```

A bare `fetch` of a disclosed contract with no group check is written as an assumption with
`establishedBy: "nothing found"` as well as listed here.

## `time`

```json
{ "effectiveTime": "topology read at TopologySnapshot.Sequenced, AuthorizedState, L40", "ledgerTime": "none", "protocolVersionGates": ["none"] }
```

- `effectiveTime`: which topology snapshot the function reads, and whether its effect can land after the
  state changes.
- `ledgerTime`: `getTime` uses and what bounds them.
- `protocolVersionGates`: every `ProtocolVersion` branch on the path, and which side the pinned network runs
  if known.

## `threshold`

```json
{ "dependsOn": "f+1 of configured sequencers", "source": "Thresholds.sequencerConnectionsSizeThreshold(configuredSequencers.size), L65; n is the count of SV node configs carrying a sequencerIdentity, L42-L55" }
```

Which n and f the function relies on, and where n is read from. When two functions derive n from different
places, that belongs in the dossier's thresholds table.

## `reproduction`

```json
{ "vehicle": "daml-script", "why": "authority and validation only", "nearestTest": "splice-0.9.1/daml/splice-dso-governance-test/daml/Splice/Scripts/DsoTestUtils.daml, helper setSynchronizerNodeConfig L478-L482" }
```

`vehicle` is one of `daml-script`, `integration-test`, `bft-simulation`, `localnet`, `none`, with one clause
on why. `nearestTest` names the closest existing test at the pin as a file path plus suite or test name, so
the hunting pass starts from a harness that already compiles. Write `none found` only after searching the
root's test directories, and say where you looked.
Daml Script can reproduce anything that is only about authority and visibility. Confirmation, ordering,
timestamps and topology need an integration test (Splice's framework under `apps/app/src/test`), the BFT
simulation tests (`synchronizer/src/test/.../bftordering/simulation`), or a LocalNet with several sequencers.

## `otherVersions`

```json
[{ "root": "canton 3.6.1", "status": "identical", "evidence": "canton/community/base/.../AuthorizationGraph.scala L120-L240 compared with canton-3.7.5 L120-L240" }]
```

For each root that holds the same project at a different version: `identical`, `changed`, `absent` or
`not-checked` (with a reason), and the file and lines compared. This is what a differential review filters
on: an identical function needs no second analysis at the other pin.

## `pin`

The version pair the function was read on, exactly as given, with nothing appended. Notes such as "body
identical in 0.10.4" go in `otherVersions`. Every prose file and the dossier start with the line
`Pin: <pin>`.

## Output files

Each analysis writes two files with the same stem: `functions/<NN-name>.md` (prose) and
`records/<NN-name>.json` (this record). Orientation writes `orientation.json`; synthesis writes
`DOSSIER.md`, `synthesis.json` and `run.json`. `scripts/check-run.py <outDir>` checks them.

## Hypothesis status

The synthesis marks each hypothesis `confirmed`, `refuted`, `partial` or `open`. `partial` means it holds on
some paths or for some clauses and fails on others; each such condition is listed in `qualifications` with a
citation. `open` and `partial` carry `nextFile`, the file to read to decide it.

## Call kinds

`calls[].kind` gains one value: `cross-repo-source-available`. Use it when the callee lives in another
checkout named in `roots`, and follow it. The three-way split is: `internal`, `cross-repo-source-available`,
`external-black-box`. The old `external-source-available` is kept for same-repo external libraries.
