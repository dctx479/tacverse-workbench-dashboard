import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {authConfiguration} from '../src/lib/auth-config.mjs'

test('password configuration alone controls the frontend entrance',()=>{
  for(const value of [undefined,'',' \n\t'])assert.equal(authConfiguration(value).enabled,false)
  const hash=createHash('sha256').update('中文密码').digest('hex')
  assert.deepEqual(authConfiguration(' '+hash.toUpperCase()+' '),{enabled:true,passwordHash:hash,validDays:7})
  for(const value of ['plaintext','g'.repeat(64),'a'.repeat(63)])assert.throws(()=>authConfiguration(value),/SHA-256 hash/)
})
