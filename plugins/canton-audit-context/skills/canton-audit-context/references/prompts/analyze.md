Analyze {{function}} in {{file}} (path root {{path}}; pin {{pin}}). It was selected because: {{why}}
{{seed_note}}
System context established so far:
{{context}}

Calls may be followed into these checkouts; when a callee is in one of them it is
cross-repo-source-available, not a black box (verify the root exists before relying on it):
{{roots}}
{{parents}}
Write the full prose analysis to {{analysis_file}}. Its first line is exactly "Pin: {{pin}}". Follow
references/ANALYSIS_FORMAT.md, and add a section titled "Canton slots" before Open Questions covering
authority, visibility, time, threshold and reproduction, as defined in references/CANTON_RECORD_FIELDS.md.
That file is the deliverable and it should be thorough.

Then write the structured record as JSON to {{records_file}}, and return the same record as a single JSON
object matching assets/schemas/record.schema.json. Include the Canton slots: authority, visibility, time,
threshold, reproduction, otherVersions, pin. When a slot is genuinely empty, keep its
shape and write "none" with a reason inside it.
The pin field is exactly "{{pin}}" with nothing appended.

otherVersions: for each root above that holds the same project at a different version, say whether this
function exists there and whether its body is identical, changed or absent, citing the file and lines you
compared. Use not-checked only with a reason.

reproduction.nearestTest: the closest existing test at the pin, as file path plus suite or test name. Search
the test directories of the root you are in before writing "none found", and say where you looked.

Follow every call this function makes. When the callee's source is available in this or another root, read
it, and record in 'propagates' what the caller depends on the callee to establish. If a precondition the
caller relies on is only established inside a callee, or only on some of the callee's paths, that belongs in
'assumptions' with 'establishedBy' naming exactly where. If nothing establishes it, say "nothing found". A
bare Daml fetch of a disclosed contract with no group check is such an assumption. When source is not
available anywhere, treat the callee as adversarial and record what is assumed about it.

Cite line numbers for every claim. Where you cannot, put it in openQuestions as "unclear; need to inspect X".
Length is not a goal.

{{pure_context}}
