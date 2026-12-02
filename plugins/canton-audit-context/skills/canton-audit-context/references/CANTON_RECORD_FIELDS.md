# Canton Record Fields

The generic record has invariants, assumptions, calls, callers, shared state and open questions. The Canton
record adds five fields. They are optional in the schema so that a pure function can leave them empty, but
"empty" must be a decision, not an omission: write `none` and say why in one clause.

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

One of `daml-script`, `integration-test`, `bft-simulation`, `localnet`, `none`, with one clause on why.
Daml Script can reproduce anything that is only about authority and visibility. Confirmation, ordering,
timestamps and topology need an integration test (Splice's framework under `apps/app/src/test`), the BFT
simulation tests (`synchronizer/src/test/.../bftordering/simulation`), or a LocalNet with several sequencers.

## `pin`

The version pair the function was read on, verbatim from the workflow argument. Every prose file starts with
it as well.

## Call kinds

`calls[].kind` gains one value: `cross-repo-source-available`. Use it when the callee lives in another
checkout named in `roots`, and follow it. The three-way split is: `internal`, `cross-repo-source-available`,
`external-black-box`. The old `external-source-available` is kept for same-repo external libraries.
