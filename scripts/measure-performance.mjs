import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import {performance} from 'node:perf_hooks'
import {readFileSync} from 'node:fs'
import {filterTasks,taskSearchText,taskFilterDefaults} from '../src/lib/filters.mjs'
const snapshot=JSON.parse(readFileSync(new URL('../public/data/workbench.json',import.meta.url),'utf8'))
const base=process.env.TEST_BASE_URL||'http://localhost:4173'
const prefix=process.env.TEST_BASE_PATH||'/tacverse-workbench-dashboard'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
const results=[]
try {
  for(const variant of ['json','gzip']){
    for(let run=0;run<3;run++){
      const context=await browser.newContext()
      if(variant==='json')await context.addInitScript(()=>{Object.defineProperty(globalThis,'DecompressionStream',{value:undefined})})
      const page=await context.newPage(),errors=[],responses=[]
      page.on('pageerror',error=>errors.push(error.message))
      page.on('response',response=>{if(response.url().includes('/data/workbench.json'))responses.push(response)})
      const started=performance.now()
      await page.goto(`${base}${prefix}/tasks/`)
      await page.locator('tbody tr').first().waitFor()
      const visibleMs=performance.now()-started
      const bytes=(await Promise.all(responses.map(async response=>(await response.body()).length))).reduce((sum,size)=>sum+size,0)
      if(errors.length)throw new Error(errors.join('\n'))
      if(variant==='gzip'&&bytes>500000)throw new Error(`Compressed snapshot exceeded 500 KB budget: ${bytes}`)
      results.push({variant,run:run+1,visibleMs:Math.round(visibleMs),bytes})
      await context.close()
    }
  }
}finally{await browser.close()}
const searchIndex=new Map(snapshot.tasks.map(task=>[task.id,taskSearchText(task)]))
const searchTimes=[]
for(let i=0;i<200;i++){
  const started=performance.now()
  filterTasks(snapshot.tasks,{...taskFilterDefaults,query:i%2?'arrange':'精密插接'},searchIndex)
  searchTimes.push(performance.now()-started)
}
const report={environment:'Local static server, desktop Chrome, fresh browser contexts, no CPU/network throttling. Data-visible time is not LCP or Lighthouse.',results,filterP95Ms:Number(searchTimes.toSorted((a,b)=>a-b)[189].toFixed(3))}
await mkdir('.cache/optimization-qa',{recursive:true})
await writeFile('.cache/optimization-qa/performance.json',JSON.stringify(report,null,2))
console.log(JSON.stringify(report,null,2))
