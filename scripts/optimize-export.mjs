import {readFile,writeFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import nextEnv from '@next/env'
import {authConfiguration} from '../src/lib/auth-config.mjs'
nextEnv.loadEnvConfig(process.cwd(),false)
// Test metadata stays outside the published static site.
await writeFile(new URL('../.next/workbench-auth.json',import.meta.url),JSON.stringify(authConfiguration(process.env.NEXT_PUBLIC_AUTH_PASSWORD_HASH||'')))
// Derive the compressed copy from the exported snapshot, never change source records.
const path=new URL('../out/data/workbench.json',import.meta.url)
const original=await readFile(path)
const compact=Buffer.from(JSON.stringify(JSON.parse(original.toString('utf8'))))
const compressed=gzipSync(compact,{level:9})
await writeFile(new URL('../out/data/workbench.json.gz',import.meta.url),compressed)
console.log(`Snapshot: ${original.length} bytes → ${compressed.length} bytes compressed (${(100*(1-compressed.length/original.length)).toFixed(1)}% reduction)`)
