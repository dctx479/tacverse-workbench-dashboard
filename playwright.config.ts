import {defineConfig,devices} from '@playwright/test'
const baseURL=process.env.TEST_BASE_URL||'http://localhost:3100'
const passwordHash=process.env.TEST_AUTH_PASSWORD_HASH||''
export default defineConfig({
  outputDir:process.env.TEST_READ_ONLY==='true'?'test-results-static':'test-results',
  testDir:'./tests/browser',fullyParallel:false,workers:1,timeout:45000,
  reporter:[['list'],['html',{open:'never',outputFolder:process.env.TEST_READ_ONLY==='true'?'playwright-report-static':'playwright-report'}]],
  use:{baseURL,trace:'retain-on-failure',screenshot:'only-on-failure',channel:process.env.BROWSER_CHANNEL||undefined,
    ...(passwordHash?{storageState:{cookies:[],origins:[{origin:new URL(baseURL).origin,localStorage:[{name:'workbench-auth',value:JSON.stringify({state:{isAuthenticated:true,token:passwordHash+'_test-session',timestamp:Date.now()},version:0})}]}]}}:{})},
  projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
  webServer:process.env.TEST_BASE_URL?undefined:{command:'npm run dev -- --port 3100',url:'http://localhost:3100',reuseExistingServer:false,env:{NEXT_PUBLIC_AUTH_PASSWORD_HASH:'',NEXT_PUBLIC_BASE_PATH:'',NEXT_DEV_DIST_DIR:'.cache/next-e2e',WORKBENCH_EDITOR_ROOT:`${process.cwd()}/.cache/e2e-editor`,WORKBENCH_EDITOR_TEST:'true'}},
})
