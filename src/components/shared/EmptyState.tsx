import { cn } from '@/lib/utils'
import { FileQuestion, Database, ListTodo, AlertCircle } from 'lucide-react'

interface EmptyStateProps {
  title: string
  description?: string
  icon?: 'file' | 'database' | 'task' | 'alert'
  action?: {
    label: string
    onClick: () => void
  }
  className?: string
}

/**
 * 空状态组件
 */
export function EmptyState({
  title,
  description,
  icon = 'file',
  action,
  className
}: EmptyStateProps) {
  const getIcon = () => {
    const iconClass = "w-16 h-16 text-gray-400 dark:text-gray-600 mx-auto mb-4"
    switch (icon) {
      case 'database':
        return <Database className={iconClass} />
      case 'task':
        return <ListTodo className={iconClass} />
      case 'alert':
        return <AlertCircle className={iconClass} />
      default:
        return <FileQuestion className={iconClass} />
    }
  }

  return (
    <div className={cn(
      "flex flex-col items-center justify-center py-12 px-4 text-center",
      className
    )}>
      {getIcon()}
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-md">
          {description}
        </p>
      )}
      {action && (
        <button
          onClick={action.onClick}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
