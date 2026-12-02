# Verified By Humans — Claude Code plugins

A Claude Code plugin marketplace. Install inside Claude Code:

```
/plugin marketplace add Verified-By-Humans/claude-plugins
/plugin install canton-audit-context@verifiedbyhumans
```

| Plugin | What it is |
|---|---|
| [`canton-audit-context`](plugins/canton-audit-context/README.md) | Audit context building specialised for Canton Network engagements: Daml, Splice, Canton nodes, the BFT orderer. Companion to the [canton-audit-kit](https://github.com/Verified-By-Humans/canton-audit-kit). |

## Layout

```
.claude-plugin/marketplace.json    # the marketplace manifest; one entry per plugin
plugins/<name>/                    # one folder per plugin, each with its own .claude-plugin/plugin.json
```

## Adding or updating a plugin

1. Put the plugin under `plugins/<name>/` with a `.claude-plugin/plugin.json` and a README.
2. Add or bump its entry in `.claude-plugin/marketplace.json`; bump `version` in both files together.
3. Run `claude plugin validate plugins/<name>` and `claude plugin validate .claude-plugin/marketplace.json`.
4. Push. Teammates pick the change up with `/plugin update <name>@verifiedbyhumans`.

Local use without installing: `claude --plugin-dir plugins/<name>`.
