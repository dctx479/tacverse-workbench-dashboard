import fs from 'node:fs/promises'
import { applyEdits, digest } from './editor-core.mjs'
import {enrichSnapshot} from '../src/lib/data-domain.mjs'

const [snapshotPath, overridePath] = process.argv.slice(2)
const base = JSON.parse(await fs.readFile(snapshotPath, 'utf8'))
const raw = overridePath?await fs.readFile(overridePath, 'utf8'):null
const result = raw?applyEdits(base, JSON.parse(raw)):enrichSnapshot(base)
if(raw)result.metadata.editor = { source: 'data/overrides/editor.json', sha256: digest(raw) }
const temporary = snapshotPath + '.editor.tmp'
await fs.writeFile(temporary, JSON.stringify(result, null, 2) + '\n')
await fs.rename(temporary, snapshotPath)
