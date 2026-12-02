# Canton Audit Context

Audit context building for Canton Network engagements. A specialisation of Trail of Bits'
`audit-context-building`: same discipline, Canton-specific orientation, cross-repository call following, and
five extra slots per function record.

## What it does

1. **Orient** over a path with the Canton entrypoint taxonomy: Daml choices with controllers and carried
   authority, HTTP routes with openapi tags, triggers with the party they act as, gRPC services, topology
   mappings. Lists every protocol-version gate it passes. Accepts seeds from the audit kit's inventories and
   hypotheses from the threat model.
2. **Analyze** each selected function in its own subagent. Prose to disk, one file per function, each stamped
   with the pin. Calls into other checkouts named in `roots` are followed, not treated as black boxes. The
   record carries authority, visibility, time, threshold and a reproduction vehicle.
3. **Synthesize** a dossier with the sections the audit kit's threat model expects, including a thresholds
   table, a time table, and a status line per hypothesis.

## Install

From the Verified By Humans marketplace, inside Claude Code:

```
/plugin marketplace add Verified-By-Humans/claude-plugins
/plugin install canton-audit-context@verifiedbyhumans
```

Or load it from a checkout of this repository without installing:

```
claude --plugin-dir /path/to/claude-plugins/plugins/canton-audit-context
```

The default `roots` and `exclude` values, and the presets below, assume the working directory is a checkout
of the [canton-audit-kit](https://github.com/Verified-By-Humans/canton-audit-kit) with its submodules and
worktrees in place. Pass `roots` explicitly on any other layout.

The plugin registers the skill `canton-audit-context`, the agent `canton-audit-context:canton-function-analyzer`
and the workflow `/canton-audit-context:canton-audit-context`.

## Run

```
/canton-audit-context:canton-audit-context {"path": "canton-3.7.5/community/base/src/main/scala/com/digitalasset/canton/topology/processing", "focus": "authorization of topology transactions and force flags", "pin": "Splice 0.10.4 / Canton 3.7.5", "outDir": "examples/canton-2026-12/audit-context/topology", "limit": 12}
```

Arguments: `path`, `focus`, `limit`, `outDir`, `pin`, `roots`, `seeds`, `hypotheses`, `exclude`. The
defaults for `roots` and `exclude` match the audit kit's checkout layout (`canton-3.7.5/`, `splice-0.10.4/`,
`canton/` at 3.6.1, `splice-0.9.1/`); override them on another layout.

## Presets for the audit kit's phase 7

| Run | path | focus | hypotheses from chapter 01 §11 |
|---|---|---|---|
| topology | `canton-3.7.5/community/base/src/main/scala/com/digitalasset/canton/topology/processing` | authorization, force flags, namespace thresholds | same n for SVs, sequencers, mediators, owners |
| sv-synchronizer | `splice-0.10.4/apps/sv/src/main/scala/org/lfdecentralizedtrust/splice/sv/onboarding` plus `.../automation/singlesv/onboarding` and `.../offboarding` | who proposes and co-signs sequencer and mediator state; peer reconcilers | Scan's list is the orderer's list |
| orderer | `canton-3.7.5/community/synchronizer/src/main/scala/com/digitalasset/canton/synchronizer/sequencer/block/bftordering/core/modules` | epoch change, state transfer, topology ticks, pruning | pruning retention exceeds lag |
| mediator | `canton-3.7.5/community/synchronizer/src/main/scala/com/digitalasset/canton/synchronizer/mediator` | verdict path, quorums, deduplication | none |
| traffic | `canton-3.7.5/community/traffic-enforcement` with `splice-0.10.4/daml/splice-amulet` as a second focus | credits, debits, who may update an account | traffic balance survives an LSU |
| lsu | `splice-0.10.4/apps/sv/src/main/scala/org/lfdecentralizedtrust/splice/sv/lsu` and `splice-0.10.4/apps/validator/src/main/scala/org/lfdecentralizedtrust/splice/validator/lsu` | schedule to announcement to roll-forward | none |
| upgrade (pin Splice 0.9.1 / Canton 3.6.1) | `splice-0.9.1/apps/sv/src/main/scala/org/lfdecentralizedtrust/splice/sv/onboarding` and `.../cometbft` | what the CometBFT side still gated at cutover | no path still decides from CometBFT config |

## Layout

```
.claude-plugin/plugin.json
skills/canton-audit-context/SKILL.md
skills/canton-audit-context/resources/CANTON_DOMAIN_NOTES.md
skills/canton-audit-context/resources/CANTON_RECORD_FIELDS.md
skills/canton-audit-context/resources/CANTON_WORKED_EXAMPLES.md
agents/canton-function-analyzer.md
workflows/canton-audit-context.js
```

## Relationship to the generic plugin

The prose layout is the generic `ANALYSIS_FORMAT.md`; this plugin does not copy it. Non-Canton code should
still go to `audit-context-building`. When the generic plugin changes its format, update
`CANTON_RECORD_FIELDS.md` and the workflow's `RECORD_SCHEMA` together.
