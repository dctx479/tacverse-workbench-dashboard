import { DatasetCard } from './DatasetCard'
import type { Dataset } from '@/lib/types'
import { EmptyState } from '../shared/EmptyState'

interface DatasetGridProps {
  datasets: Dataset[]
  loading?: boolean
  onDatasetClick?: (dataset: Dataset) => void
}

/**
 * 数据集网格组件
 */
export function DatasetGrid({ datasets, loading, onDatasetClick }: DatasetGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="animate-pulse bg-gray-200 dark:bg-gray-700 h-64 rounded-lg"
          />
        ))}
      </div>
    )
  }

  if (datasets.length === 0) {
    return (
      <EmptyState
        title="暂无数据集"
        description="当前平台下没有可用的数据集"
        icon="database"
      />
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {datasets.map((dataset) => (
        <DatasetCard
          key={dataset.id}
          dataset={dataset}
          onClick={onDatasetClick}
        />
      ))}
    </div>
  )
}
