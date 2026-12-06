import fs from 'node:fs/promises'
import { applyEdits, digest,emptyEdits } from './editor-core.mjs'
import {applyTaskHistory} from './task-progress.mjs'

const [snapshotPath, overridePath] = process.argv.slice(2)
const base = JSON.parse(await fs.readFile(snapshotPath, 'utf8'))
const previousTasks=JSON.stringify(base.tasks)
const previousPlan=JSON.stringify(base.metadata.phase1_plan)
applyTaskHistory(base)
const raw = overridePath?await fs.readFile(overridePath, 'utf8'):null
const result = applyEdits(base,raw?JSON.parse(raw):emptyEdits())
if(JSON.stringify(result.tasks)!==previousTasks||JSON.stringify(result.metadata.phase1_plan)!==previousPlan)result.metadata.generated_at=new Date().toISOString()
if(raw)result.metadata.editor = { source: 'data/overrides/editor.json', sha256: digest(raw) }
const temporary = snapshotPath + '.editor.tmp'
await fs.writeFile(temporary, JSON.stringify(result, null, 2) + '\n')
await fs.rename(temporary, snapshotPath)
