import {spawn} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const original=JSON.parse(await readFile('out/data/workbench.json','utf8'))
const compressed=await readFile('out/data/workbench.json.gz')
assert.deepEqual(JSON.parse(gunzipSync(compressed).toString('utf8')),original,'Compressed snapshot must preserve every source record')
assert.ok(compressed.length<=500000,'Compressed snapshot must remain under the 500 KB budget')
const manifest=JSON.parse(await readFile('.next/routes-manifest.json','utf8'))
const auth=JSON.parse(await readFile('.next/workbench-auth.json','utf8'))
const base=manifest.basePath||'',port=Number(process.env.STATIC_TEST_PORT||4174),origin=`http://127.0.0.1:${port}`
const server=spawn('python',['scripts/serve_export.py','--base-path',base,'--port',String(port)],{stdio:'inherit',windowsHide:true})
let serverError
server.on('error',error=>{serverError=error})
try {
  let ready=false
  for(let attempt=0;attempt<100;attempt++){
    if(serverError)throw serverError
    if(server.exitCode!==null)throw new Error('Static server exited before becoming ready')
    try{if((await fetch(`${origin}${base}/`)).ok){ready=true;break}}catch{/* Wait for startup. */}
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  if(!ready)throw new Error('Static preview did not start within 10 seconds')
  const tests=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test',...process.argv.slice(2)],{stdio:'inherit',windowsHide:true,env:{...process.env,TEST_BASE_URL:origin,TEST_BASE_PATH:base,TEST_READ_ONLY:'true',TEST_AUTH_PASSWORD_HASH:auth.passwordHash}})
  process.exitCode=await new Promise((resolve,reject)=>{tests.on('error',reject);tests.on('exit',code=>resolve(code??1))})
}finally{server.kill()}
