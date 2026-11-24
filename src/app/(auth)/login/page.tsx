/**
 * 登录页面
 */

'use client'

import { LoginForm } from '@/components/auth/LoginForm'
import { useAuth } from '@/lib/auth'
import { useEffect } from 'react'

export default function LoginPage() {
  const checkAuth = useAuth(state => state.checkAuth)

  useEffect(() => {
    // 如果已经认证，直接跳转到首页
    if (checkAuth()) {
      window.location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH||''}/`)
    }
  }, [checkAuth])

  const handleSuccess = () => {
    window.location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH||''}/`)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 px-4">
      <div className="max-w-md w-full">
        <div className="bg-gray-800 rounded-lg shadow-xl p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">
              TacVerse Workbench
            </h1>
            <p className="text-gray-400">
              数据/任务管理平台
            </p>
          </div>

          <LoginForm onSuccess={handleSuccess} />

          <div className="mt-6 text-center text-sm text-gray-500">
            <p>访问密码仅控制界面展示；静态数据文件可直接访问。</p>
          </div>
        </div>

        <div className="mt-8 text-center text-sm text-gray-600">
          <p>© 2026 TacVerse</p>
        </div>
      </div>
    </div>
  )
}
