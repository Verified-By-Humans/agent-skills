Build the system model for {{path}} (pin {{pin}}) from the per-function records below. Write it to
{{out_dir}}/DOSSIER.md, and return the structured summary as a single JSON object matching
assets/schemas/synthesis.schema.json.

Orientation:
{{orientation}}

Per-function records:
{{records}}

The per-function prose is on disk under {{out_dir}}/functions/ — read any of it you need.

The dossier starts with the pin and has these sections, in this order, numbered:
1. Modules. 2. Actors and trust. 3. Entrypoints by kind, with who reaches each and what authority the body
carries. 4. Cross-function invariants: the ones no single record could state. 5. Disagreements between
records, both quoted. 6. Unenforced assumptions, carried verbatim. 7. Fragility clusters. 8. Thresholds:
every n and f the functions rely on and where each reads n from; two sources for the same n is the point of
the table. 9. Time: topology snapshots read and acted on later, ledger-time uses, protocol-version gates and
which side is live if known. 10. Hypotheses: for each one below, confirmed with a citation, refuted with a
citation, or open with the file to read next. 11. Reproduction plan: for each open item, which vehicle.
12. Open questions, carried forward from every record.

Hypotheses handed in:
{{hypotheses}}

These assumptions were recorded as established by nothing:
{{unestablished}}
Carry them into section 6 verbatim. Do not upgrade them into findings.

{{pure_context}}
