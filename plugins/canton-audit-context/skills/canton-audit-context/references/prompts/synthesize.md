Build the system model for {{path}} (pin {{pin}}) from the per-function records below. Write it to
{{out_dir}}/DOSSIER.md. Its first line is exactly "Pin: {{pin}}".

Orientation:
{{orientation}}

Per-function records:
{{records}}

The per-function prose is on disk under {{out_dir}}/functions/ — read any of it you need.
{{parents}}
After the pin line, the dossier has these sections as "## N. Title" headings, in this order:
1. Modules. 2. Actors and trust. 3. Entrypoints by kind, with who reaches each and what authority the body
carries. 4. Cross-function invariants: the ones no single record could state. 5. Disagreements between
records, both quoted. 6. Unenforced assumptions, carried verbatim, one numbered item each. 7. Fragility
clusters. 8. Thresholds: every n and f the functions rely on and where each reads n from; two sources for the
same n is the point of the table. 9. Time and versions: topology snapshots read and acted on later,
ledger-time uses, protocol-version gates and which side is live if known, and from the records'
otherVersions which analyzed functions are identical, changed or absent in the other roots. 10. Hypotheses:
for each one below, confirmed or refuted with a citation, partial with each qualification cited, or open with
the file to read next. 11. Reproduction plan: for each open item, which vehicle and the nearest existing
test. 12. Open questions, carried forward from every record.

Hypotheses handed in:
{{hypotheses}}

These assumptions were recorded as established by nothing:
{{unestablished}}
Carry them into section 6 verbatim. Do not upgrade them into findings.

Finally, write the summary you return, as JSON, to {{out_dir}}/synthesis.json, and write this run manifest,
verbatim, to {{out_dir}}/run.json:
{{manifest}}
Return the summary as a single JSON object matching assets/schemas/synthesis.schema.json.

{{pure_context}}
