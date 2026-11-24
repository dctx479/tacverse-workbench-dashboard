import {defineConfig,devices} from '@playwright/test'
export default defineConfig({
  testDir:'./tests/browser',fullyParallel:false,workers:1,timeout:45000,
  reporter:[['list'],['html',{open:'never'}]],
  use:{baseURL:process.env.TEST_BASE_URL||'http://localhost:3100',trace:'retain-on-failure',screenshot:'only-on-failure',channel:process.env.BROWSER_CHANNEL||undefined},
  projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
  webServer:process.env.TEST_BASE_URL?undefined:{command:'npm run dev -- --port 3100',url:'http://localhost:3100',reuseExistingServer:false,env:{NEXT_PUBLIC_AUTH_ENABLED:'false',NEXT_PUBLIC_BASE_PATH:'',NEXT_DEV_DIST_DIR:'.cache/next-e2e',WORKBENCH_EDITOR_ROOT:`${process.cwd()}/.cache/e2e-editor`,WORKBENCH_EDITOR_TEST:'true'}},
})
