// A document binding identifies a file, never its location on someone's machine.
export function sourceFileName(value = '') {
  return String(value).split(/\r?\n/).map(line => {
    let name = line.trim().replace(/^\[\d+\]\s*/, '')
    if (/^https?:\/\//i.test(name)) {
      try { name = decodeURIComponent(new URL(name).pathname) } catch { return '来源文件' }
    }
    return name.replace(/\\/g, '/').split('/').filter(Boolean).at(-1) || ''
  }).filter(Boolean).join('\n')
}

export function sourceFileOptions(snapshot, task) {
  const names = new Set()
  const add = value => sourceFileName(value).split('\n').filter(Boolean).forEach(name => names.add(name))
  for (const item of snapshot?.metadata.inputs || []) add(item.file)
  for (const row of [...(snapshot?.tasks || []), ...(task ? [task] : [])]) {
    for (const source of [...(row.demand_sources || []), ...(row.demand_source_candidates || []), ...(row.provenance || [])]) {
      add(source.file)
      if (source.details?.['来源文件']) add(source.details['来源文件'])
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

// Apply at the snapshot/API boundary as well as when rendering/exporting.
// Imported workbooks and private catalog files retain their original locations.
export function hideSourceFilePaths(value) {
  if (!value || typeof value !== 'object') return value
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string' && ['file', '来源文件', '源文件路径', '文件路径', 'source_path'].includes(key)) value[key] = sourceFileName(item)
    else if (typeof item === 'string' && key === 'url' && item && !/^https?:\/\//i.test(item)) value[key] = ''
    else if (item && typeof item === 'object') hideSourceFilePaths(item)
  }
  return value
}
