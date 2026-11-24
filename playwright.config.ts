import {defineConfig,devices} from '@playwright/test'
export default defineConfig({
  testDir:'./tests/browser',fullyParallel:false,workers:1,timeout:45000,
  reporter:[['list'],['html',{open:'never'}]],
  use:{baseURL:process.env.TEST_BASE_URL||'http://localhost:3000',trace:'retain-on-failure',screenshot:'only-on-failure',channel:process.env.BROWSER_CHANNEL||undefined},
  projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}],
  webServer:process.env.TEST_BASE_URL?undefined:{command:'npm run dev -- --port 3000',url:'http://localhost:3000',reuseExistingServer:!process.env.CI,env:{NEXT_PUBLIC_AUTH_ENABLED:'false',NEXT_PUBLIC_BASE_PATH:''}},
})
