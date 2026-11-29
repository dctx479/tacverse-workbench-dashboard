import {test,expect} from '@playwright/test'
import {createHash} from 'node:crypto'
const prefix=process.env.TEST_BASE_PATH||'',readOnly=process.env.TEST_READ_ONLY==='true'
const passwordHash=process.env.TEST_AUTH_PASSWORD_HASH||'',password=process.env.TEST_LOGIN_PASSWORD||''
test.use({storageState:{cookies:[],origins:[]}})

test('the static entrance follows password configuration without a separate enable switch',async({page})=>{
  test.skip(!readOnly,'Checks the exported build configuration')
  await page.goto(`${prefix}/`)
  if(passwordHash){
    await expect(page).toHaveURL(/\/login\//)
    await expect(page.getByLabel('访问密码',{exact:true})).toBeVisible()
  }else{
    await expect(page.getByRole('heading',{name:'仪表盘总览',exact:true})).toBeVisible()
    await page.goto(`${prefix}/login/`)
    await expect(page).not.toHaveURL(/\/login\//)
  }
})

test('configured entrance rejects wrong passwords',async({page})=>{
  test.skip(!readOnly||!passwordHash,'Requires a configured static build')
  await page.goto(`${prefix}/login/`)
  await page.getByLabel('访问密码',{exact:true}).fill('incorrect-test-password')
  await page.getByRole('button',{name:'登录',exact:true}).click()
  await expect(page.getByText('密码错误，请重试',{exact:true})).toBeVisible()
  await expect(page).toHaveURL(/\/login\//)
})

test('configured entrance accepts the password without requiring secure-context crypto APIs',async({page})=>{
  test.skip(!readOnly||!passwordHash||!password||createHash('sha256').update(password).digest('hex')!==passwordHash,'Requires a test password matching the static build')
  await page.addInitScript(()=>Object.defineProperty(crypto,'subtle',{value:undefined}))
  await page.goto(`${prefix}/login/`)
  await page.getByLabel('访问密码',{exact:true}).fill(password)
  await page.getByRole('button',{name:'登录',exact:true}).click()
  await expect(page.getByRole('heading',{name:'仪表盘总览',exact:true})).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading',{name:'仪表盘总览',exact:true})).toBeVisible()
})
