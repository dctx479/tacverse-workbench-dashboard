/**
 * AuthGuard 组件
 * 保护需要认证的页面
 */

'use client'

import { useEffect, ReactNode } from 'react'
import { useAuth, isAuthEnabled } from '@/lib/auth'

interface AuthGuardProps {
  children: ReactNode
}

export function AuthGuard({ children }: AuthGuardProps) {
  const checkAuth = useAuth(state => state.checkAuth)
  const isAuthenticated = useAuth(state => state.isAuthenticated)

  useEffect(() => {
    if (!checkAuth()) {
      window.location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH||''}/login/`)
    }
  }, [checkAuth])

  // 未认证时不渲染内容
  if (isAuthEnabled() && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-white">验证身份中...</div>
      </div>
    )
  }

  return <>{children}</>
}
