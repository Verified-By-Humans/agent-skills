# Canton Audit Context

Audit context building for Canton Network engagements. A specialisation of Trail of Bits'
`audit-context-building`: same discipline, Canton-specific orientation, cross-repository call following, and
five extra slots per function record.

## What it does

1. **Orient** over a path with the Canton entrypoint taxonomy: Daml choices with controllers and carried
   authority, HTTP routes with openapi tags, triggers with the party they act as, gRPC services, topology
   mappings. Lists every protocol-version gate it passes. Accepts seeds (functions to
   analyze first) and hypotheses (statements to confirm or refute).
2. **Analyze** each selected function in its own subagent. Prose to disk, one file per function, each stamped
   with the pin. Calls into other checkouts named in `roots` are followed, not treated as black boxes. The
   record carries authority, visibility, time, threshold and a reproduction vehicle.
3. **Synthesize** a twelve-section dossier, including a thresholds table, a time table, and a status line
   per hypothesis.

## Install

**Claude Code**, from the Verified By Humans marketplace:

```
/plugin marketplace add Verified-By-Humans/agent-skills
/plugin install canton-audit-context@verifiedbyhumans
```

Or load it from a checkout without installing: `claude --plugin-dir /path/to/agent-skills/plugins/canton-audit-context`.

**Any other agent that supports the Agent Skills format** (Codex, and others that read `SKILL.md`): the
portable unit is the skill directory `skills/canton-audit-context/`. Copy or link it into the place your
agent discovers skills. From this plugin's folder:

```
skills/canton-audit-context/scripts/install-skill.sh <repo>/.agents/skills        # Codex, repo-level
skills/canton-audit-context/scripts/install-skill.sh ~/.agents/skills             # Codex, user-level
skills/canton-audit-context/scripts/install-skill.sh <repo>/.claude/skills        # Claude Code without the plugin
```

Add `--link` to symlink instead of copy. In Codex the skill then appears under `$canton-audit-context`;
`agents/openai.yaml` carries its display metadata.

## Documentation server

Installing the plugin also registers the public Canton Network documentation server as `canton-docs`
(`https://docs.canton.network/mcp`, streamable HTTP, no authentication). It provides
`search_canton_network_docs` and `query_docs_filesystem_canton_network_docs`. Its best use comes
after this skill, when you look for bugs: is the behaviour documented upstream as intended?

- **Not version-pinned.** It describes the latest release, not the version you pinned. Cite source at
  the pin, or a pinned clone of `canton-network/cf-docs`.
- **Not live state.** It does not report what MainNet runs.
- **Not used by the analyzer agent.** The analyzer's tools stay Read, Grep, Glob and Write, so context
  building reads code only. The main session can use the server.

Other agents: register the same URL as a streamable-HTTP MCP server.

**Privacy.** The plugin sends `docs.canton.network` whatever an agent writes in its calls to that server:
searches and documentation queries. The server also offers a `submit_feedback` tool; deny it if agents should
not send feedback. That site's own terms apply. The plugin contacts no other server.
Disable the `canton-docs` server in `/mcp` if queries about an engagement should not leave it.

## What is portable and what is Claude-specific

| Piece | Portable | Notes |
|---|---|---|
| `skills/canton-audit-context/SKILL.md` | yes | Agent Skills frontmatter; the procedure is written for any agent |
| `references/` | yes | domain notes, record fields, worked examples, analysis format, prompt templates |
| `assets/schemas/` | yes | the three JSON schemas, generated from the workflow; `export-schemas.mjs --check` reports drift |
| `scripts/` | yes | Python 3 standard library and POSIX sh; one Node script to regenerate schemas; `import-journal.py` reads a Claude Code journal |
| `agents/openai.yaml` | Codex | display metadata only |
| `agents/canton-function-analyzer.md` (plugin level) | Claude Code | the per-function subagent |
| `workflows/canton-audit-context.js` (plugin level) | Claude Code | the parallel runner; same schemas, and prompts equivalent to the templates |
| `.mcp.json` (plugin level) | any MCP client | the Canton docs server; register the URL by hand elsewhere |

On an agent without a workflow runner the three steps run sequentially: render the prompt with
`scripts/render-prompt.py`, send it to a fresh context, validate the JSON that comes back with
`scripts/validate-record.py`, repeat per function, then synthesize. The dossier is the same.

## Roots

`roots` maps a label to a checkout path, so that a call from Splice into Canton is read instead of treated as
a black box. There is no default: without it, calls are followed only inside the checkout that holds `path`.
Any folder layout works. For example, with the two repositories cloned side by side:

```json
{ "canton 3.7.5": "canton/community", "splice 0.10.4": "splice" }
```

Add a second checkout of the same project at another version to have each function compared across versions.
Save the map as a file to verify it with `scripts/check-roots.py roots.json`.

## Run

```
/canton-audit-context:canton-audit-context {"path": "canton/community/base/src/main/scala/com/digitalasset/canton/topology/processing", "focus": "authorization of topology transactions and force flags", "pin": "Splice 0.10.4 / Canton 3.7.5", "roots": {"canton 3.7.5": "canton/community", "splice 0.10.4": "splice"}, "outDir": "audit-context/topology", "limit": 12}
```

Arguments: `path`, `focus`, `limit`, `outDir`, `pin`, `roots`, `seeds`, `hypotheses`, `exclude`, `parents`.
`exclude` defaults to tests, generated bindings and the Canton copy vendored inside a `splice*` checkout.

- **Seeds** are analyzed as given, one each, before anything orientation ranks. The limit is raised to cover
  the seeds, up to forty. A seed whose function does not exist at the pin is reported and skipped.
- **Parents** are output directories of earlier dossiers. Orientation does not re-rank what they analyzed,
  analyzers cite them, and the synthesis puts disagreements with them in section 5.
- **Retries.** Each agent is retried once when it returns nothing. Whatever still failed is listed in the
  result and in `run.json`; resume the run to finish it.

## Output

```
<outDir>/
  orientation.json
  functions/NN-<name>.md      prose, first line "Pin: <pin>"
  records/NN-<name>.json      the record: five Canton slots, otherVersions, nearestTest, pin
  DOSSIER.md                  twelve numbered sections, first line "Pin: <pin>"
  synthesis.json              hypothesis statuses (confirmed, refuted, partial, open), thresholds, fragility
  run.json                    the arguments, which functions were selected, analyzed, failed or cut
```

Check a run before relying on it. In Claude Code, ask it to run the skill's `check-run.py` on the output
directory. From this plugin's folder in a checkout:

```
python3 skills/canton-audit-context/scripts/check-run.py <outDir>
```

Runs made with 0.2.x kept their records only in the Claude Code session journal. Import them, then check
with `--legacy` so the fields added in 0.3.0 are reported as warnings:

```
python3 skills/canton-audit-context/scripts/import-journal.py <journal.jsonl> <outDir>
python3 skills/canton-audit-context/scripts/check-run.py <outDir> --legacy
```

## Example targets

Paths assume the side-by-side layout above, with the pinned versions checked out.

| Run | path | focus | example hypothesis |
|---|---|---|---|
| topology | `canton/community/base/src/main/scala/com/digitalasset/canton/topology/processing` | authorization, force flags, namespace thresholds | same n for SVs, sequencers, mediators, owners |
| sv-synchronizer | `splice/apps/sv/src/main/scala/org/lfdecentralizedtrust/splice/sv/onboarding` plus `.../automation/singlesv/onboarding` and `.../offboarding` | who proposes and co-signs sequencer and mediator state; peer reconcilers | Scan's list is the orderer's list |
| orderer | `canton/community/synchronizer/src/main/scala/com/digitalasset/canton/synchronizer/sequencer/block/bftordering/core/modules` | epoch change, state transfer, topology ticks, pruning | pruning retention exceeds lag |
| mediator | `canton/community/synchronizer/src/main/scala/com/digitalasset/canton/synchronizer/mediator` | verdict path, quorums, deduplication | none |
| traffic | `canton/community/traffic-enforcement` with `splice/daml/splice-amulet` as a second focus | credits, debits, who may update an account | traffic balance survives an LSU |
| lsu | `splice/apps/sv/src/main/scala/org/lfdecentralizedtrust/splice/sv/lsu` and `splice/apps/validator/src/main/scala/org/lfdecentralizedtrust/splice/validator/lsu` | schedule to announcement to roll-forward | none |
| upgrade (pin Splice 0.9.1 / Canton 3.6.1) | `splice/apps/sv/src/main/scala/org/lfdecentralizedtrust/splice/sv/onboarding` and `.../cometbft` | what the CometBFT side still gated at cutover | no path still decides from CometBFT config |

## Layout

```
.claude-plugin/plugin.json
LICENSE, NOTICE                                   # CC BY-SA 4.0, derivative of Trail of Bits' plugin
skills/canton-audit-context/
  SKILL.md                                        # portable: Agent Skills format
  LICENSE, NOTICE                                 # copies, so they travel with the skill directory
  references/                                     # notes, fields, examples, analysis format, prompts/
  assets/schemas/                                 # orientation, record, synthesis JSON schemas
  scripts/                                        # render-prompt, validate-record, check-run, collect-unestablished,
                                                  # check-roots, import-journal, export-schemas, install-skill
  agents/openai.yaml                              # Codex display metadata
.mcp.json                                         # Canton docs MCP server
agents/canton-function-analyzer.md                # Claude Code subagent
workflows/canton-audit-context.js                 # Claude Code workflow
```

## Relationship to the generic plugin

`references/ANALYSIS_FORMAT.md` is a verbatim copy of the generic plugin's, bundled so the skill is
self-contained. Non-Canton code should still go to `audit-context-building`. When the generic plugin changes
its format, update the copy, `CANTON_RECORD_FIELDS.md` and the workflow's `RECORD_SCHEMA` together, then run
`scripts/export-schemas.mjs` to regenerate the JSON schemas.
