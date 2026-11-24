import fs from 'node:fs/promises'
import { applyEdits, digest } from './editor-core.mjs'

const [snapshotPath, overridePath] = process.argv.slice(2)
const base = JSON.parse(await fs.readFile(snapshotPath, 'utf8'))
const raw = await fs.readFile(overridePath, 'utf8')
const result = applyEdits(base, JSON.parse(raw))
result.metadata.editor = { source: 'data/overrides/editor.json', sha256: digest(raw) }
const temporary = snapshotPath + '.editor.tmp'
await fs.writeFile(temporary, JSON.stringify(result, null, 2) + '\n')
await fs.rename(temporary, snapshotPath)
