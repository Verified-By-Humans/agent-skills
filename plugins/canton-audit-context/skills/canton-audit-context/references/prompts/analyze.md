Analyze {{function}} in {{file}} (path root {{path}}; pin {{pin}}). It was selected because: {{why}}

System context established so far:
{{context}}

Calls may be followed into these checkouts; when a callee is in one of them it is
cross-repo-source-available, not a black box (verify the root exists before relying on it):
{{roots}}

Write the full prose analysis to {{analysis_file}}. Its first line names the pin. Follow
references/ANALYSIS_FORMAT.md, and add a section titled "Canton slots" before Open Questions covering
authority, visibility, time, threshold and reproduction, as defined in references/CANTON_RECORD_FIELDS.md.
That file is the deliverable and it should be thorough. Then return only the structured record as a single
JSON object matching assets/schemas/record.schema.json, including the Canton slots and the pin. Write "none"
with a reason in a slot that is genuinely empty.

Follow every call this function makes. When the callee's source is available in this or another root, read
it, and record in 'propagates' what the caller depends on the callee to establish. If a precondition the
caller relies on is only established inside a callee, or only on some of the callee's paths, that belongs in
'assumptions' with 'establishedBy' naming exactly where. If nothing establishes it, say "nothing found". A
bare Daml fetch of a disclosed contract with no group check is such an assumption. When source is not
available anywhere, treat the callee as adversarial and record what is assumed about it.

Cite line numbers for every claim. Where you cannot, put it in openQuestions as "unclear; need to inspect X".
Length is not a goal.

{{pure_context}}
