/**
 * TacVerse Workbench Dashboard - 认证模块
 * 客户端轻量级认证实现（SHA-256 密码哈希 + localStorage Token）
 */

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AuthState } from './types'
import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex} from '@noble/hashes/utils.js'
import {authConfiguration} from './auth-config.mjs'

// 认证配置
const AUTH_CONFIG = authConfiguration(process.env.NEXT_PUBLIC_AUTH_PASSWORD_HASH || '')

/**
 * SHA-256 密码哈希
 */
async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  return bytesToHex(sha256(data))
}

/**
 * 生成访问 Token
 */
function generateToken(passwordHash: string): string {
  const timestamp = Date.now()
  const nonce=crypto.getRandomValues(new Uint8Array(16))
  return `${passwordHash}_${timestamp}_${bytesToHex(nonce)}`
}

/**
 * Zustand 认证状态管理
 * 支持 localStorage 持久化
 */
export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: !AUTH_CONFIG.enabled, // 未启用认证时默认已认证
      token: null,
      timestamp: 0,

      /**
       * 登录方法
       * @param password 用户输入的密码
       * @returns 登录是否成功
       */
      login: async (password: string) => {
        // 如果未启用认证，直接返回成功
        if (!AUTH_CONFIG.enabled) {
          set({ isAuthenticated: true })
          return true
        }

        // 计算密码哈希
        const hash = await hashPassword(password)

        // 验证密码
        if (hash === AUTH_CONFIG.passwordHash) {
          const token = generateToken(hash)
          const timestamp = Date.now()

          set({
            isAuthenticated: true,
            token,
            timestamp,
          })

          return true
        }

        return false
      },

      /**
       * 登出方法
       */
      logout: () => {
        set({
          isAuthenticated: false,
          token: null,
          timestamp: 0,
        })
      },

      /**
       * 检查认证状态
       * @returns 是否已认证且未过期
       */
      checkAuth: () => {
        // 如果未启用认证，始终返回 true
        if (!AUTH_CONFIG.enabled) {
          return true
        }

        const state = get()

        // 检查是否已认证
        if (!state.isAuthenticated || !state.token) {
          return false
        }
        if(!state.token.startsWith(AUTH_CONFIG.passwordHash+'_')){
          get().logout()
          return false
        }

        // 检查 Token 是否过期
        const expireTime = AUTH_CONFIG.validDays * 24 * 3600 * 1000
        const isExpired = Date.now() - state.timestamp > expireTime

        if (isExpired) {
          get().logout()
          return false
        }

        return true
      },
    }),
    {
      name: 'workbench-auth', // localStorage key
      storage: createJSONStorage(() => typeof window === 'undefined'
        ? { getItem: () => null, setItem: () => {}, removeItem: () => {} }
        : window.localStorage),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        token: state.token,
        timestamp: state.timestamp,
      }),
    }
  )
)

/**
 * 获取 Token 剩余有效时间（毫秒）
 */
export function getTokenRemainingTime(): number {
  const state = useAuth.getState()
  if (!state.isAuthenticated || !state.token) {
    return 0
  }

  const expireTime = AUTH_CONFIG.validDays * 24 * 3600 * 1000
  const elapsed = Date.now() - state.timestamp
  return Math.max(0, expireTime - elapsed)
}

/**
 * 格式化剩余时间为可读字符串
 */
export function formatRemainingTime(ms: number): string {
  if (ms <= 0) return '已过期'

  const days = Math.floor(ms / (24 * 3600 * 1000))
  const hours = Math.floor((ms % (24 * 3600 * 1000)) / (3600 * 1000))

  if (days > 0) {
    return `${days} 天 ${hours} 小时`
  }
  return `${hours} 小时`
}

/**
 * 检查认证是否已启用
 */
export function isAuthEnabled(): boolean {
  return AUTH_CONFIG.enabled
}
