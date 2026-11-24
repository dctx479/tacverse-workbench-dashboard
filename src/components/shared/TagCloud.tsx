/**
 * TagCloud 组件
 * 标签云展示
 */

'use client'

interface TagCloudProps {
  tags: string[]
  onTagClick?: (tag: string) => void
  maxDisplay?: number
  className?: string
}

export function TagCloud({
  tags,
  onTagClick,
  maxDisplay = 10,
  className = ''
}: TagCloudProps) {
  const displayTags = tags.slice(0, maxDisplay)
  const hiddenCount = tags.length - displayTags.length

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {displayTags.map((tag, index) => (
        <button
          key={index}
          onClick={() => onTagClick?.(tag)}
          className="px-3 py-1 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-md transition-colors"
        >
          {tag}
        </button>
      ))}
      {hiddenCount > 0 && (
        <span className="px-3 py-1 bg-gray-800 text-gray-500 text-sm rounded-md">
          +{hiddenCount}
        </span>
      )}
    </div>
  )
}
