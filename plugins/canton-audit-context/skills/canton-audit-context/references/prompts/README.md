# Prompt templates

The three prompts the procedure uses, as templates with `{{placeholders}}`. Claude Code's workflow holds
the same text inline (it cannot read files at run time); any other agent, or a person driving one, renders
these with `scripts/render-prompt.py` and sends the result to a fresh context per function.

| Template | Sent to | Returns |
|---|---|---|
| `orient.md` | one context over the whole path | JSON matching `assets/schemas/orientation.schema.json` |
| `analyze.md` | one fresh context per selected function | a prose file on disk plus JSON matching `record.schema.json` |
| `synthesize.md` | one context with every record | `DOSSIER.md` on disk plus JSON matching `synthesis.schema.json` |

Placeholders: `{{path}}`, `{{pin}}`, `{{scope_line}}`, `{{exclude}}`, `{{roots}}`, `{{seeds}}`,
`{{function}}`, `{{file}}`, `{{why}}`, `{{context}}`, `{{analysis_file}}`, `{{out_dir}}`, `{{orientation}}`,
`{{records}}`, `{{hypotheses}}`, `{{unestablished}}`, `{{pure_context}}`.
