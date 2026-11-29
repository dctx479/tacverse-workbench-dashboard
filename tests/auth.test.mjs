import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

test('password entrance validates login, invalidates old password sessions and expires after seven days',async()=>{
  process.env.NEXT_PUBLIC_AUTH_ENABLED='false'
  process.env.NEXT_PUBLIC_AUTH_PASSWORD_HASH=createHash('sha256').update('test-only-password').digest('hex')
  const {useAuth,isAuthEnabled}=await import('../src/lib/auth.ts')
  assert.equal(isAuthEnabled(),true)
  useAuth.setState({isAuthenticated:false,token:null,timestamp:0})
  assert.equal(useAuth.getState().checkAuth(),false)
  assert.equal(await useAuth.getState().login('incorrect'),false)
  assert.equal(await useAuth.getState().login('test-only-password'),true)
  assert.equal(useAuth.getState().checkAuth(),true)
  useAuth.setState({token:'old-password-version_token'})
  assert.equal(useAuth.getState().checkAuth(),false)
  assert.equal(await useAuth.getState().login('test-only-password'),true)
  useAuth.setState({timestamp:Date.now()-8*24*3600*1000})
  assert.equal(useAuth.getState().checkAuth(),false)
  assert.equal(useAuth.getState().isAuthenticated,false)
})
