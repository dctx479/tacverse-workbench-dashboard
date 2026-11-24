import {test,expect} from '@playwright/test'
import {createHash} from 'node:crypto'
test('optional entrance gate checks password and expires sessions',async()=>{
  process.env.NEXT_PUBLIC_AUTH_ENABLED='true'
  process.env.NEXT_PUBLIC_AUTH_PASSWORD_HASH=createHash('sha256').update('test-only-password').digest('hex')
  const {useAuth}=await import('../../src/lib/auth')
  useAuth.setState({isAuthenticated:false,token:null,timestamp:0})
  expect(useAuth.getState().checkAuth()).toBe(false)
  expect(await useAuth.getState().login('incorrect')).toBe(false)
  expect(await useAuth.getState().login('test-only-password')).toBe(true)
  expect(useAuth.getState().checkAuth()).toBe(true)
  useAuth.setState({timestamp:Date.now()-8*24*3600*1000})
  expect(useAuth.getState().checkAuth()).toBe(false)
  expect(useAuth.getState().isAuthenticated).toBe(false)
})
