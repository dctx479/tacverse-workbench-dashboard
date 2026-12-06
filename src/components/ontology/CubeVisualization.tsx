'use client'

import { useMemo, useRef, useState } from 'react'
import type { Task, Taxonomy } from '@/lib/types'
import type { OntologySelection } from './ontology-types'
import {taskTagValues} from '@/lib/phase1-planning.mjs'

interface Point {
  key: string
  scene: string
  capability: string
  object: string
  count: number
  position: [number, number, number]
  color: string
}

export default function CubeVisualization({ taxonomy, tasks, onSelect }: {
  taxonomy: Taxonomy
  tasks: Task[]
  onSelect: (selection: OntologySelection) => void
}) {
  const [rotation, setRotation] = useState({ yaw: -0.6, pitch: 0.45 })
  const [zoom, setZoom] = useState(1)
  const [selectedKey, setSelectedKey] = useState('')
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean } | null>(null)
  const moved = useRef(false)
  const points = useMemo(() => {
    const scenes = taxonomy.dimensions.scenes.domains.map(item => item.name)
    const capabilities = taxonomy.dimensions.capabilities.families.map(item => item.name)
    const objects = taxonomy.dimensions.objects.categories.map(item => item.name)
    const position = (index: number, length: number) => length > 1 ? (index / (length - 1) - 0.5) * 2 : 0
    const entries = new Map<string, Point>()
    tasks.forEach(task => taskTagValues(task,'scene').forEach(scene=>{
      const sceneIndex = scenes.indexOf(scene)
      if (sceneIndex < 0) return
      [...new Set(task.tags.capability)].forEach(capability => {
        const capabilityIndex = capabilities.indexOf(capability)
        if (capabilityIndex < 0) return
        [...new Set(task.tags.object)].forEach(object => {
          const objectIndex = objects.indexOf(object)
          if (objectIndex < 0) return
          const key = JSON.stringify([scene, capability, object])
          const existing = entries.get(key)
          if (existing) existing.count += 1
          else entries.set(key, {
            key, scene, capability, object, count: 1,
            position: [position(sceneIndex, scenes.length), position(capabilityIndex, capabilities.length), position(objectIndex, objects.length)],
            color: `hsl(${220 + 120 * sceneIndex / Math.max(1, scenes.length - 1)},65%,48%)`,
          })
        })
      })
    }))
    return [...entries.values()]
  }, [taxonomy, tasks])

  function project([x, y, z]: [number, number, number]) {
    const rx = x * Math.cos(rotation.yaw) + z * Math.sin(rotation.yaw)
    const rz = -x * Math.sin(rotation.yaw) + z * Math.cos(rotation.yaw)
    const ry = y * Math.cos(rotation.pitch) - rz * Math.sin(rotation.pitch)
    const depth = y * Math.sin(rotation.pitch) + rz * Math.cos(rotation.pitch)
    const scale = 140 * zoom / (1 + depth * 0.1)
    return { x: 300 + rx * scale, y: 220 - ry * scale, depth }
  }
  const selected = points.find(point => point.key === selectedKey)
  const axes = [
    { end: [1.35, 0, 0] as [number, number, number], name: '场景域 X', color: '#dc2626' },
    { end: [0, 1.35, 0] as [number, number, number], name: '任务族 Y', color: '#16a34a' },
    { end: [0, 0, 1.35] as [number, number, number], name: '操作物体 Z', color: '#2563eb' },
  ]
  const corners = Array.from({ length: 8 }, (_, index) => [index & 1 ? 1 : -1, index & 2 ? 1 : -1, index & 4 ? 1 : -1] as [number, number, number])
  const edges = corners.flatMap((corner, index) => [1, 2, 4].filter(bit => (index & bit) === 0).map(bit => ({ from: project(corner), to: project(corners[index | bit]), key: `${index}-${bit}` })))

  function select(point: Point) {
    if (moved.current) return
    setSelectedKey(point.key)
    onSelect({ scene: point.scene, capability: point.capability, object: point.object })
  }

  return <section className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 space-y-3" aria-label="三维任务标签空间">
    <h2 className="text-lg font-semibold">3D 任务标签空间</h2>
    <p className="text-sm text-gray-600 dark:text-gray-400">按任务已有标签展开组合，共 {points.length} 个非空组合。只显示词典内且三种标签均已填写的任务；不推测缺失标签。拖动旋转、滑块缩放，点击点查看对应任务。</p>
    {points.length === 0 ? <p className="text-gray-500 py-8">当前任务没有可展示的完整三维标签组合。</p> : <>
      <svg viewBox="0 0 600 440" className="w-full max-h-[440px] rounded bg-gray-50 dark:bg-gray-900 select-none" style={{ touchAction: 'none' }} role="group" aria-label="可拖动旋转的三维任务空间"
        onPointerDown={event => {
          moved.current = false
          drag.current = { x: event.clientX, y: event.clientY, ...rotation, moved: false }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => {
          const initial = drag.current
          if (!initial) return
          const dx = event.clientX - initial.x
          const dy = event.clientY - initial.y
          if (Math.abs(dx) + Math.abs(dy) > 5) moved.current = true
          setRotation({ yaw: initial.yaw + dx * 0.008, pitch: Math.max(-1.4, Math.min(1.4, initial.pitch + dy * 0.008)) })
        }}
        onPointerUp={event => {
          drag.current = null
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
        }}
        onPointerCancel={() => { drag.current = null }}>
        <title>真实任务标签组合，X 为场景域，Y 为任务族，Z 为操作物体</title>
        {edges.map(edge => <line key={edge.key} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y} stroke="#9ca3af" strokeWidth="1" />)}
        {axes.map(axis => {
          const origin = project([0, 0, 0])
          const end = project(axis.end)
          return <g key={axis.name}><line x1={origin.x} y1={origin.y} x2={end.x} y2={end.y} stroke={axis.color} strokeWidth="2" /><text x={end.x} y={end.y - 8} textAnchor="middle" fill={axis.color} fontSize="12">{axis.name}</text></g>
        })}
        {points.map(point => ({ point, projection: project(point.position) })).sort((a, b) => b.projection.depth - a.projection.depth).map(({ point, projection }) => <circle key={point.key} cx={projection.x} cy={projection.y} r={selectedKey === point.key ? 8 : 4 + Math.min(3, Math.sqrt(point.count))} fill={point.color} stroke={selectedKey === point.key ? '#111827' : 'white'} strokeWidth={selectedKey === point.key ? 2 : 1} tabIndex={0} role="button" aria-label={`${point.scene} × ${point.capability} × ${point.object}，${point.count} 个任务`} className="cursor-pointer focus:outline-none focus:stroke-black" onPointerDown={event => { event.stopPropagation(); moved.current = false }} onClick={() => select(point)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); moved.current = false; select(point) } }}><title>{point.scene} × {point.capability} × {point.object}：{point.count} 个任务</title></circle>)}
      </svg>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">缩放<input aria-label="三维空间缩放" type="range" min="0.6" max="1.3" step="0.05" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label>
        <button type="button" className="text-blue-600 hover:underline" onClick={() => { setRotation({ yaw: -0.6, pitch: 0.45 }); setZoom(1); setSelectedKey('') }}>重置视角</button>
      </div>
      {selected && <p className="text-sm p-3 rounded bg-blue-50 dark:bg-blue-900/30">{selected.scene} × {selected.capability} × {selected.object}：{selected.count} 个任务。对应清单见下方。</p>}
    </>}
  </section>
}
