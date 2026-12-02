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

**Claude Code**, from the Verified By Humans marketplace:

```
/plugin marketplace add Verified-By-Humans/claude-plugins
/plugin install canton-audit-context@verifiedbyhumans
```

Or load it from a checkout without installing: `claude --plugin-dir /path/to/claude-plugins/plugins/canton-audit-context`.

**Any other agent that supports the Agent Skills format** (Codex, and others that read `SKILL.md`): the
portable unit is the skill directory `skills/canton-audit-context/`. Copy or link it into the place your
agent discovers skills:

```
skills/canton-audit-context/scripts/install-skill.sh <repo>/.agents/skills        # Codex, repo-level
skills/canton-audit-context/scripts/install-skill.sh ~/.agents/skills             # Codex, user-level
skills/canton-audit-context/scripts/install-skill.sh <repo>/.claude/skills        # Claude Code without the plugin
```

Add `--link` to symlink instead of copy. In Codex the skill then appears under `$canton-audit-context`;
`agents/openai.yaml` carries its display metadata.

## What is portable and what is Claude-specific

| Piece | Portable | Notes |
|---|---|---|
| `skills/canton-audit-context/SKILL.md` | yes | Agent Skills frontmatter; the procedure is written for any agent |
| `references/` | yes | domain notes, record fields, worked examples, analysis format, prompt templates |
| `assets/schemas/` | yes | the three JSON schemas, generated from the workflow so they cannot drift |
| `scripts/` | yes | Python 3 standard library and POSIX sh; one Node script to regenerate schemas |
| `agents/openai.yaml` | Codex | display metadata only |
| `agents/canton-function-analyzer.md` (plugin level) | Claude Code | the per-function subagent |
| `workflows/canton-audit-context.js` (plugin level) | Claude Code | the parallel runner; same prompts and schemas as the templates |

On an agent without a workflow runner the three steps run sequentially: render the prompt with
`scripts/render-prompt.py`, send it to a fresh context, validate the JSON that comes back with
`scripts/validate-record.py`, repeat per function, then synthesize. The dossier is the same.

The default `roots` and `exclude` values, and the presets below, assume the working directory is a checkout
of the [canton-audit-kit](https://github.com/Verified-By-Humans/canton-audit-kit) with its submodules and
worktrees in place. Pass `roots` explicitly on any other layout; `scripts/check-roots.py` verifies them.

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
LICENSE, NOTICE                                   # CC BY-SA 4.0, derivative of Trail of Bits' plugin
skills/canton-audit-context/
  SKILL.md                                        # portable: Agent Skills format
  references/                                     # notes, fields, examples, analysis format, prompts/
  assets/schemas/                                 # orientation, record, synthesis JSON schemas
  scripts/                                        # render-prompt, validate-record, collect-unestablished,
                                                  # check-roots, export-schemas, install-skill
  agents/openai.yaml                              # Codex display metadata
agents/canton-function-analyzer.md                # Claude Code subagent
workflows/canton-audit-context.js                 # Claude Code workflow
```

## Relationship to the generic plugin

`references/ANALYSIS_FORMAT.md` is a verbatim copy of the generic plugin's, bundled so the skill is
self-contained. Non-Canton code should still go to `audit-context-building`. When the generic plugin changes
its format, update the copy, `CANTON_RECORD_FIELDS.md` and the workflow's `RECORD_SCHEMA` together, then run
`scripts/export-schemas.mjs` to regenerate the JSON schemas.
