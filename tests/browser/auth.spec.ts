import {test,expect} from '@playwright/test'
import {createHash} from 'node:crypto'
test('optional entrance gate checks password and expires sessions',async()=>{
  process.env.NEXT_PUBLIC_AUTH_ENABLED='false' // Legacy switches no longer override a configured password.
  process.env.NEXT_PUBLIC_AUTH_PASSWORD_HASH=createHash('sha256').update('test-only-password').digest('hex')
  const {useAuth,isAuthEnabled}=await import('../../src/lib/auth')
  expect(isAuthEnabled()).toBe(true)
  useAuth.setState({isAuthenticated:false,token:null,timestamp:0})
  expect(useAuth.getState().checkAuth()).toBe(false)
  expect(await useAuth.getState().login('incorrect')).toBe(false)
  expect(await useAuth.getState().login('test-only-password')).toBe(true)
  expect(useAuth.getState().checkAuth()).toBe(true)
  useAuth.setState({token:'old-password-version_token'})
  expect(useAuth.getState().checkAuth()).toBe(false)
  expect(await useAuth.getState().login('test-only-password')).toBe(true)
  useAuth.setState({timestamp:Date.now()-8*24*3600*1000})
  expect(useAuth.getState().checkAuth()).toBe(false)
  expect(useAuth.getState().isAuthenticated).toBe(false)
})
