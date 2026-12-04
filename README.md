# Verified By Humans — Claude Code plugins

A Claude Code plugin marketplace. Install inside Claude Code:

```
/plugin marketplace add Verified-By-Humans/agent-skills
/plugin install canton-audit-context@verifiedbyhumans
```

| Plugin | What it is |
|---|---|
| [`canton-audit-context`](plugins/canton-audit-context/README.md) | Audit context building specialised for Canton Network engagements: Daml, Splice, Canton nodes, the BFT orderer. |

## Layout

```
.claude-plugin/marketplace.json    # the marketplace manifest; one entry per plugin
plugins/<name>/                    # one folder per plugin, each with its own .claude-plugin/plugin.json
```

## Adding or updating a plugin

1. Put the plugin under `plugins/<name>/` with a `.claude-plugin/plugin.json` and a README.
2. Add or bump its entry in `.claude-plugin/marketplace.json`; bump `version` in both files together, and
   wherever else the plugin repeats it (search for the old number).
3. Run `claude plugin validate plugins/<name>` and `claude plugin validate .claude-plugin/marketplace.json`.
4. Push. Teammates pick the change up with `/plugin update <name>@verifiedbyhumans`.

Local use without installing: `claude --plugin-dir plugins/<name>`.

## Other agents

Each plugin's `skills/<skill>/` directory follows the Agent Skills format and is the portable unit. Copy or
link it into the directory your agent reads skills from (Codex: `.agents/skills` in the repo or
`~/.agents/skills`); each skill ships `scripts/install-skill.sh` for that. The `agents/` and `workflows/`
folders at the plugin level are Claude Code accelerators and are not needed elsewhere.

## License

[CC BY-SA 4.0](LICENSE). `canton-audit-context` derives from Trail of Bits' `audit-context-building`; see its
[NOTICE](plugins/canton-audit-context/NOTICE).
