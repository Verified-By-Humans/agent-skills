export const meta = {
  name: 'canton-audit-context',
  description: 'Build a Canton audit context dossier: orient with the Canton entrypoint taxonomy, analyze each function to disk following calls across the Splice and Canton checkouts, synthesize a threat-model-shaped system model',
  whenToUse:
    'Before vulnerability hunting on Canton Network code (Daml, Splice, Canton nodes, the BFT orderer). Pass a path, or {path, focus, limit, outDir, pin, roots, seeds, hypotheses, exclude, parents}.',
  phases: [
    { title: 'Orient', detail: 'modules, entrypoints by kind, actors, state, protocol-version gates; rank functions beyond the seeds' },
    { title: 'Analyze', detail: 'one agent per function; prose and record to disk; authority, visibility, time, threshold, other versions' },
    { title: 'Synthesize', detail: 'cross-function invariants, thresholds table, time windows, hypothesis status, fragility; run files to disk' },
  ],
}

const VERSION = '0.4.0'

// A slash command can deliver the JSON arguments as text; any other string is a path.
const input = typeof args === 'string' && args.trim().startsWith('{') ? JSON.parse(args) : args
const target = typeof input === 'string' ? { path: input } : input ?? {}
const root = target.path ?? '.'
const focus = target.focus ?? null
const outDir = target.outDir ?? 'audit-context'
const pin = target.pin ?? 'unpinned'
const hypotheses = Array.isArray(target.hypotheses) ? target.hypotheses : []
const parents = Array.isArray(target.parents) ? target.parents : []
const seedsGiven = Array.isArray(target.seeds) ? target.seeds : []

// Other checkouts a call can be followed into: label -> path. Agents verify a root exists before relying on it.
const roots = target.roots ?? {}

// Things orientation must not count: tests, the Canton copy vendored inside Splice, generated bindings.
const exclude = target.exclude ?? [
  '**/src/test/**',
  '**/*-test/**',
  'splice*/canton/**',
  'splice*/canton-fork/**',
  '**/*Grpc.scala',
  '**/openapi-ts-client/**',
  '**/target/**',
  '**/node_modules/**',
  '**/.daml/**',
]

const ENTRYPOINT_KINDS = ['daml-choice', 'daml-create', 'http-route', 'trigger', 'grpc-service', 'topology-mapping', 'console-command', 'p2p-frame', 'other']

const ORIENTATION_SCHEMA = {
  type: 'object',
  required: ['modules', 'entrypoints', 'actors', 'state', 'candidates'],
  properties: {
    modules: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'path', 'role'],
        properties: { name: { type: 'string' }, path: { type: 'string' }, role: { type: 'string' } },
      },
    },
    entrypoints: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'file', 'kind', 'reachableBy'],
        properties: {
          name: { type: 'string' },
          file: { type: 'string' },
          kind: { type: 'string', enum: ENTRYPOINT_KINDS },
          reachableBy: { type: 'string', description: 'which actor can reach this and how: controller party, openapi tag and auth scheme, acting party of a trigger, member role, required authorizers' },
          authorityCarried: { type: 'string', description: 'for a Daml choice: the template signatories whose authority the body runs with; for a trigger: the party it acts as; else "n/a"' },
        },
      },
    },
    actors: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'trust'],
        properties: {
          name: { type: 'string' },
          trust: { type: 'string', enum: ['untrusted', 'semi-trusted', 'trusted', 'unclear'] },
          note: { type: 'string' },
        },
      },
    },
    state: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'file', 'writtenBy'],
        properties: {
          name: { type: 'string' },
          file: { type: 'string' },
          writtenBy: { type: 'array', items: { type: 'string' } },
          timeIndexed: { type: 'string', description: 'if topology state: read at which snapshot or effective time; else "no"' },
        },
      },
    },
    protocolVersionGates: {
      type: 'array',
      description: 'Branches on ProtocolVersion seen while orienting, with file and the versions on each side.',
      items: { type: 'object', required: ['file', 'condition'], properties: { file: { type: 'string' }, condition: { type: 'string' } } },
    },
    candidates: {
      type: 'array',
      description: 'Functions worth per-function depth beyond the seeds, most important first. Never a seed or part of one.',
      items: {
        type: 'object',
        required: ['name', 'file', 'why'],
        properties: {
          name: { type: 'string' },
          file: { type: 'string' },
          why: { type: 'string' },
          kind: { type: 'string', enum: ENTRYPOINT_KINDS },
        },
      },
    },
    seedsMissing: {
      type: 'array',
      description: 'Names of seeds, exactly as given, whose function does not exist at the pin. Empty when all exist.',
      items: { type: 'string' },
    },
    language: { type: 'string', description: 'daml | scala | mixed | other' },
  },
}

const CANTON_FIELDS = {
  authority: {
    type: 'object',
    required: ['actingParties', 'carriesAuthorityOf', 'evidence'],
    properties: {
      actingParties: { type: 'array', items: { type: 'string' } },
      carriesAuthorityOf: { type: 'array', items: { type: 'string' } },
      evidence: { type: 'string' },
    },
  },
  visibility: {
    type: 'array',
    description: 'Inputs that arrive by disclosure or from Scan or another context source, each with what checks it.',
    items: { type: 'string' },
  },
  time: {
    type: 'object',
    required: ['effectiveTime', 'ledgerTime', 'protocolVersionGates'],
    properties: {
      effectiveTime: { type: 'string' },
      ledgerTime: { type: 'string' },
      protocolVersionGates: { type: 'array', items: { type: 'string' } },
    },
  },
  threshold: {
    type: 'object',
    required: ['dependsOn', 'source'],
    properties: { dependsOn: { type: 'string' }, source: { type: 'string' } },
  },
  reproduction: {
    type: 'object',
    required: ['vehicle', 'why', 'nearestTest'],
    properties: {
      vehicle: { type: 'string', enum: ['daml-script', 'integration-test', 'bft-simulation', 'localnet', 'none'] },
      why: { type: 'string' },
      nearestTest: { type: 'string', description: 'the closest existing test: file path and suite or test name, at the pin; or "none found" with where you looked' },
    },
  },
  otherVersions: {
    type: 'array',
    description: 'For each root holding the same project at another version: whether this function exists there and whether its body is the same. Empty only when no such root exists.',
    items: {
      type: 'object',
      required: ['root', 'status', 'evidence'],
      properties: {
        root: { type: 'string', description: 'the roots label, e.g. "canton 3.6.1"' },
        status: { type: 'string', enum: ['identical', 'changed', 'absent', 'not-checked'] },
        evidence: { type: 'string', description: 'file and lines compared, or what changed' },
      },
    },
  },
  pin: { type: 'string', description: 'exactly the pin given, nothing appended; version notes belong in otherVersions' },
}

const RECORD_SCHEMA = {
  type: 'object',
  required: ['function', 'file', 'analysisFile', 'invariants', 'assumptions', 'calls', 'openQuestions', 'authority', 'visibility', 'time', 'threshold', 'reproduction', 'otherVersions', 'pin'],
  properties: {
    function: { type: 'string' },
    file: { type: 'string' },
    lines: { type: 'string' },
    analysisFile: { type: 'string' },
    invariants: {
      type: 'array',
      items: { type: 'object', required: ['claim', 'evidence'], properties: { claim: { type: 'string' }, evidence: { type: 'string' } } },
    },
    assumptions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['claim', 'establishedBy'],
        properties: { claim: { type: 'string' }, establishedBy: { type: 'string', description: 'the function or line, or "nothing found"' } },
      },
    },
    calls: {
      type: 'array',
      items: {
        type: 'object',
        required: ['callee', 'kind', 'propagates'],
        properties: {
          callee: { type: 'string' },
          kind: { type: 'string', enum: ['internal', 'external-source-available', 'cross-repo-source-available', 'external-black-box'] },
          root: { type: 'string', description: 'for cross-repo: which root it was read in' },
          propagates: { type: 'string' },
        },
      },
    },
    callers: { type: 'array', items: { type: 'string' } },
    sharedState: { type: 'array', items: { type: 'string' } },
    openQuestions: { type: 'array', items: { type: 'string' } },
    ...CANTON_FIELDS,
  },
}

const SYNTHESIS_SCHEMA = {
  type: 'object',
  required: ['dossierFile', 'trustBoundaries', 'fragilityClusters', 'thresholds', 'hypothesesStatus', 'unresolved'],
  properties: {
    dossierFile: { type: 'string' },
    trustBoundaries: {
      type: 'array',
      items: { type: 'object', required: ['actor', 'entrypoint', 'reaches'], properties: { actor: { type: 'string' }, entrypoint: { type: 'string' }, reaches: { type: 'string' } } },
    },
    fragilityClusters: {
      type: 'array',
      items: { type: 'object', required: ['area', 'why'], properties: { area: { type: 'string' }, why: { type: 'string' } } },
    },
    thresholds: {
      type: 'array',
      description: 'Every threshold the analyzed functions rely on, with where n is read from. Disagreements between sources are the point.',
      items: { type: 'object', required: ['threshold', 'nSource', 'usedBy'], properties: { threshold: { type: 'string' }, nSource: { type: 'string' }, usedBy: { type: 'array', items: { type: 'string' } } } },
    },
    hypothesesStatus: {
      type: 'array',
      items: {
        type: 'object',
        required: ['hypothesis', 'status', 'evidence', 'qualifications'],
        properties: {
          hypothesis: { type: 'string' },
          status: { type: 'string', enum: ['confirmed', 'refuted', 'partial', 'open'], description: 'partial: holds on some paths or for some clauses and fails on others' },
          evidence: { type: 'string' },
          qualifications: { type: 'array', items: { type: 'string' }, description: 'each condition, path or clause on which the status differs; empty when none' },
          nextFile: { type: 'string', description: 'for open or partial: the file to read next to decide it' },
        },
      },
    },
    unresolved: { type: 'array', items: { type: 'string' } },
  },
}

const PURE_CONTEXT = `This is context building, not vulnerability hunting. Describe structure, invariants, and
assumptions. Do not name vulnerabilities, propose fixes, write exploits, or assign severity. An unenforced
assumption is recorded as an unenforced assumption, not as a bug.`

const rootsText = Object.entries(roots).map(([k, v]) => `- ${k}: ${v}`).join('\n')
  || '- (none given; follow calls only inside the checkout that holds the path)'
const excludeText = exclude.map(e => `- ${e}`).join('\n')
const parentsText = parents.length
  ? `These dossiers already exist for this engagement:\n${parents.map(p => `- ${p} (DOSSIER.md, functions/, records/)`).join('\n')}`
  : ''

// One retry per agent. The harness already retries API errors inside agent(); this covers a run of them,
// e.g. a short network outage. A second null is reported, not retried again.
async function run(prompt, opts) {
  const first = await agent(prompt, opts)
  if (first) return first
  log(`${opts.label}: no result, retrying once`)
  return agent(prompt, { ...opts, label: `${opts.label} (retry)` })
}

// Seeds are analyzed as given, one candidate each. Orientation used to split a seed into several candidates,
// which spent the limit on one seed and dropped the others. Candidates that overlap a seed are removed here.
const STOP = new Set(['with', 'from', 'plus', 'and', 'the', 'path', 'also', 'only', 'body', 'side'])
const base = f => String(f ?? '').split(/[;,]/)[0].trim().split('/').pop()
const memberTokens = name => (String(name).match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [])
  .filter(t => t.length > 3 && !STOP.has(t) && (/^[a-z]/.test(t) || t.includes('_')))
const overlapsSeed = (c, seedList) =>
  seedList.some(s => base(s.file) === base(c.file) && (c.name === s.name || memberTokens(c.name).some(t => s.name.includes(t))))

const slug = name => String(name).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'function'
const fileStem = (candidate, index) => `${String(index + 1).padStart(2, '0')}-${slug(candidate.name)}`

phase('Orient')

const scopeLine = focus ? `Restrict the scan to ${focus} and anything it calls.` : 'Cover the whole path.'
const seedsText = seedsGiven.length
  ? `Seeds, which the workflow analyzes as given, one each, before anything you rank:\n${JSON.stringify(seedsGiven)}
Do not list a seed, or any function a seed's name covers, among your candidates. If a seed's function does not
exist at the pin, put its name, exactly as given, in seedsMissing.`
  : 'No seeds were given.'

const orientation = await run(
  `Map the Canton Network code at ${root} well enough to decide where depth is warranted. Pin: ${pin}. ${scopeLine}

Skip paths matching:
${excludeText}

Read broadly and shallowly. Identify the modules and what each is for; the actors and how much each is
trusted; the state that outlives a single call, saying for topology state at which snapshot it is read; and
the entrypoints, each with its kind:
- daml-choice: a Daml choice. reachableBy is its controller; authorityCarried is the template's signatories.
  Note nonconsuming choices.
- daml-create: a template whose creation is reachable from outside through a choice body.
- http-route: a route in an openapi file under src/main/openapi. reachableBy is its tag (external, internal,
  admin) and security scheme.
- trigger: a class extending a *Trigger base. reachableBy is what wakes it; authorityCarried is the party it
  submits as.
- grpc-service: a Canton or Splice gRPC service. reachableBy is the member role the interceptor requires.
- topology-mapping: a TopologyMapping subtype. reachableBy is its required authorizers.
- console-command, p2p-frame, other: as named.
Also list every branch on ProtocolVersion you pass while orienting.

Calls may be followed into these checkouts (verify a root exists before relying on it):
${rootsText}

${parentsText ? `${parentsText}\nRead each one's DOSSIER.md and the file names under functions/. Do not rank a function one of them already analyzed.\n` : ''}
${seedsText}

Then rank the functions that warrant per-function analysis beyond the seeds. Rank by how much of the
system's correctness rests on them: functions that decide authority, that validate a config or a topology
transaction, that derive or apply a threshold, that read topology at a snapshot and act on it later, that
build a submission on behalf of a privileged party, or that sit on a path between an untrusted actor and
persistent state. Skip getters, setters, pass-throughs and generated code. Order most important first.
Return at most 40 candidates.

Before returning, write the object you return as JSON to ${outDir}/orientation.json using the Write tool.

${PURE_CONTEXT}`,
  { schema: ORIENTATION_SCHEMA, label: 'orient', phase: 'Orient' },
)

if (!orientation) {
  return { error: 'Orientation returned no result after one retry. Resume this run once the API is reachable.', root, pin }
}

const missing = new Set(orientation.seedsMissing ?? [])
const seeds = seedsGiven.filter(s => !missing.has(s.name)).map(s => ({ ...s, why: s.why ?? 'it was given as a seed', seed: true }))
if (missing.size) log(`Seeds not found at ${pin}, skipped: ${[...missing].join(', ')}`)

const ranked = (orientation.candidates ?? []).filter(c => !overlapsSeed(c, seeds))
const splitAway = (orientation.candidates ?? []).length - ranked.length
if (splitAway) log(`Dropped ${splitAway} ranked candidate(s) that overlap a seed; each seed is analyzed once, as given.`)

const DEFAULT_LIMIT = 12
const MAX_LIMIT = 40
const budgeted = budget.total ? Math.max(4, Math.floor(budget.remaining() / 60_000)) : DEFAULT_LIMIT
const requested = target.limit ?? budgeted
const limit = Math.min(Math.max(requested, seeds.length), MAX_LIMIT)
const selected = [...seeds, ...ranked].slice(0, limit)
const notSelected = [...seeds, ...ranked].slice(limit)

if (selected.length === 0) {
  return { error: 'Orientation found no functions worth analyzing and no seeds were usable.', root, pin, orientation }
}
if (seeds.length > requested) log(`Limit raised from ${requested} to ${limit} to cover the seeds.`)

log(
  `Oriented (${pin}): ${orientation.modules.length} modules, ${orientation.entrypoints.length} entrypoints, ` +
    `${(orientation.protocolVersionGates ?? []).length} protocol-version gates, ${seeds.length} seeds + ${ranked.length} ranked. Analyzing ${selected.length}.`,
)
if (notSelected.length > 0) {
  log(`Not analyzed (${notSelected.length}, below the cut): ${notSelected.map(c => c.name).join(', ')}`)
}

phase('Analyze')

const context = JSON.stringify({
  pin,
  language: orientation.language,
  actors: orientation.actors,
  entrypoints: orientation.entrypoints,
  state: orientation.state,
  protocolVersionGates: orientation.protocolVersionGates ?? [],
})

const results = await pipeline(selected, (candidate, _item, index) =>
  run(
    `Analyze ${candidate.name} in ${candidate.file} (path root ${root}; pin ${pin}). It was selected because: ${candidate.why}
${candidate.seed ? 'This is a seed: analyze everything its name covers as one analysis.\n' : ''}
System context established so far:
${context}

Calls may be followed into these checkouts; when a callee is in one of them it is
cross-repo-source-available, not a black box (verify the root exists before relying on it):
${rootsText}
${parentsText ? `\n${parentsText}\nWhen a callee was already analyzed in one of them, cite that analysis file instead of re-deriving it.\n` : ''}
Write the full prose analysis to ${outDir}/functions/${fileStem(candidate, index)}.md using the Write tool.
Its first line is exactly "Pin: ${pin}". That file is the deliverable and it should be thorough.

Then write the structured record you are about to return, as JSON, to
${outDir}/records/${fileStem(candidate, index)}.json, and return it. Include the Canton slots: authority,
visibility, time, threshold, reproduction, otherVersions, pin. When a slot is genuinely empty, keep
its shape and write "none" with a reason inside it. The pin field is exactly "${pin}" with nothing appended.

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

${PURE_CONTEXT}`,
    {
      agentType: 'canton-audit-context:canton-function-analyzer',
      schema: RECORD_SCHEMA,
      label: candidate.name,
      phase: 'Analyze',
    },
  ),
)

const records = results.filter(Boolean)
const failed = selected.filter((_, i) => !results[i]).map(c => c.name)

if (records.length === 0) {
  return { error: 'Every function analysis failed after one retry each. Resume this run once the API is reachable; orientation is cached.', root, pin, failed }
}

log(`Analyzed ${records.length}/${selected.length}. Prose under ${outDir}/functions/, records under ${outDir}/records/.`)
if (failed.length) log(`Failed after retry, resume to complete: ${failed.join(', ')}`)

phase('Synthesize')

const unestablished = records.flatMap(r =>
  (r.assumptions ?? [])
    .filter(a => /nothing found/i.test(a.establishedBy ?? ''))
    .map(a => `${r.function}: ${a.claim}`),
)

const hypothesesText = hypotheses.length
  ? hypotheses.map((h, i) => `${i + 1}. ${h}`).join('\n')
  : '(none given)'

const manifest = {
  version: VERSION,
  path: root,
  pin,
  focus,
  outDir,
  roots,
  exclude,
  parents,
  seeds: seedsGiven,
  seedsMissing: [...missing],
  hypotheses,
  limit,
  selected: selected.map((c, i) => ({ name: c.name, file: c.file, seed: Boolean(c.seed), stem: fileStem(c, i), analyzed: Boolean(results[i]) })),
  notAnalyzed: notSelected.map(c => c.name),
  failed,
  unestablishedCount: unestablished.length,
}

const synthesis = await run(
  `Build the system model for ${root} (pin ${pin}) from the per-function records below. Write it to
${outDir}/DOSSIER.md using the Write tool. Its first line is exactly "Pin: ${pin}".

Orientation:
${JSON.stringify({ modules: orientation.modules, actors: orientation.actors, entrypoints: orientation.entrypoints, state: orientation.state, protocolVersionGates: orientation.protocolVersionGates ?? [] })}

Per-function records:
${JSON.stringify(records)}

The per-function prose is on disk under ${outDir}/functions/ — read any of it you need.
${parentsText ? `\n${parentsText}\nCite them by path and section instead of repeating what they establish. Where a record here disagrees with a parent dossier, put both in section 5.\n` : ''}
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
${hypothesesText}

These assumptions were recorded as established by nothing:
${unestablished.length > 0 ? unestablished.join('\n') : '(none)'}
Carry them into section 6 verbatim. Do not upgrade them into findings.

Finally, using the Write tool:
- write the summary object you are about to return, as JSON, to ${outDir}/synthesis.json;
- write this run manifest, verbatim, to ${outDir}/run.json:
${JSON.stringify(manifest)}

${PURE_CONTEXT}`,
  { schema: SYNTHESIS_SCHEMA, label: 'synthesize', phase: 'Synthesize' },
)

if (!synthesis) log(`Synthesis returned no result after one retry. Records are on disk; resume this run to synthesize.`)

return {
  version: VERSION,
  root,
  pin,
  dossier: synthesis?.dossierFile ?? `${outDir}/DOSSIER.md`,
  analyzed: records.map(r => ({ function: r.function, file: r.file, analysis: r.analysisFile, reproduction: r.reproduction?.vehicle, nearestTest: r.reproduction?.nearestTest })),
  failed,
  notAnalyzed: notSelected.map(c => c.name),
  seedsMissing: [...missing],
  trustBoundaries: synthesis?.trustBoundaries ?? [],
  fragilityClusters: synthesis?.fragilityClusters ?? [],
  thresholds: synthesis?.thresholds ?? [],
  hypothesesStatus: synthesis?.hypothesesStatus ?? [],
  unenforcedAssumptions: unestablished,
  unresolved: synthesis?.unresolved ?? [],
  check: `python3 <skill>/scripts/check-run.py ${outDir}`,
}
