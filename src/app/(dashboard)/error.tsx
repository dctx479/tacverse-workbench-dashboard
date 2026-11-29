'use client'
export default function DashboardError({retry}:{error:unknown;retry:()=>void}) {
  return <div role="alert" className="m-6 surface p-6"><h1 className="text-xl font-semibold">页面暂时无法显示</h1><p className="my-3 text-gray-600">请重试加载，或返回总览继续查看数据。</p><button onClick={retry} className="btn-secondary">重试页面</button></div>
}
