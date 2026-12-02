#!/usr/bin/env node
// Extracts the JSON schemas from the Claude Code workflow script so that assets/schemas/ never drifts
// from it. Usage: node scripts/export-schemas.mjs [--check]
// The workflow is the source of truth for Claude Code; the JSON files are what every other agent reads.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const here = dirname(fileURLToPath(import.meta.url))
const workflow = join(here, '..', '..', '..', 'workflows', 'canton-audit-context.js')
const outDir = join(here, '..', 'assets', 'schemas')
const src = readFileSync(workflow, 'utf8')
const start = src.indexOf('const ENTRYPOINT_KINDS')
const end = src.indexOf('const PURE_CONTEXT')
if (start < 0 || end < 0) throw new Error('schema block not found in workflow')
const block = src.slice(start, end) + '\n;({ ORIENTATION_SCHEMA, RECORD_SCHEMA, SYNTHESIS_SCHEMA })'
const schemas = vm.runInNewContext(block, {})
const files = {
  'orientation.schema.json': schemas.ORIENTATION_SCHEMA,
  'record.schema.json': schemas.RECORD_SCHEMA,
  'synthesis.schema.json': schemas.SYNTHESIS_SCHEMA,
}
const check = process.argv.includes('--check')
let drift = 0
for (const [name, schema] of Object.entries(files)) {
  const path = join(outDir, name)
  const text = JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: name.replace('.schema.json', ''), ...schema }, null, 2) + '\n'
  if (check) {
    if (!existsSync(path) || readFileSync(path, 'utf8') !== text) { console.error(`drift: ${name}`); drift++ }
  } else {
    writeFileSync(path, text)
    console.log(`wrote ${path}`)
  }
}
if (check) { console.log(drift ? `${drift} schema(s) out of date; run without --check` : 'schemas in sync'); process.exit(drift ? 1 : 0) }
