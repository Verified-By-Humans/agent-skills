# Contributing

Open an issue for a bug or a wrong claim about Canton. For a wrong claim, include the version, file and lines.

## Layout

```
.claude-plugin/marketplace.json    # the marketplace manifest; one entry per plugin
plugins/<name>/                    # one folder per plugin, each with its own .claude-plugin/plugin.json
plugins/<name>/skills/<skill>/     # the portable part, in the Agent Skills format
```

A plugin's own `agents/` and `workflows/` folders are for Claude Code only.

## Changing a plugin

1. Try it without installing: `claude --plugin-dir plugins/<name>`.
2. Bump `version` in the plugin's `plugin.json`, in `marketplace.json`, and wherever else the plugin repeats it
   (search for the old number).
3. Run the checks:

   ```
   claude plugin validate .claude-plugin/marketplace.json
   claude plugin validate plugins/<name>
   ```

For `canton-audit-context`, also:

- After changing a schema in the workflow, run `export-schemas.mjs` from the skill's `scripts/` folder.
  `--check` reports drift.
- Make prompt changes in both the workflow and `references/prompts/`.
- Keep the plugin's `LICENSE` and `NOTICE` identical to the copies in the skill folder.

## Adding a plugin

Put it under `plugins/<name>/` with a `.claude-plugin/plugin.json` and a README, then add an entry to
`marketplace.json`. Include a `LICENSE` if its terms differ from this repository's.

Once a change is on `main`, users get it with `/plugin update <name>@verifiedbyhumans`.
