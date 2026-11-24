import { cn } from '@/lib/utils'

interface LoadingSkeletonProps {
  className?: string
  count?: number
  variant?: 'card' | 'table' | 'text' | 'circle'
}

/**
 * 加载骨架屏组件
 */
export function LoadingSkeleton({ className, count = 1, variant = 'card' }: LoadingSkeletonProps) {
  const skeletons = Array.from({ length: count }, (_, i) => i)

  const getVariantClasses = () => {
    switch (variant) {
      case 'card':
        return 'h-32 rounded-lg'
      case 'table':
        return 'h-12 rounded'
      case 'text':
        return 'h-4 rounded'
      case 'circle':
        return 'h-12 w-12 rounded-full'
      default:
        return 'h-32 rounded-lg'
    }
  }

  return (
    <>
      {skeletons.map((i) => (
        <div
          key={i}
          className={cn(
            'animate-pulse bg-gray-200 dark:bg-gray-700',
            getVariantClasses(),
            className
          )}
        />
      ))}
    </>
  )
}

/**
 * 卡片骨架屏
 */
export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <LoadingSkeleton count={count} variant="card" />
    </div>
  )
}

/**
 * 表格骨架屏
 */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-4">
          <LoadingSkeleton variant="table" className="flex-1" />
        </div>
      ))}
    </div>
  )
}
