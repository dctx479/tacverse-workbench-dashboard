import type { Taxonomy, Task } from '@/lib/types'

export interface OntologyMatrix {
  rows: string[]
  columns: string[]
  values: (number | string | null)[][]
}

export type OntologyTaxonomy = Taxonomy & {
  matrices: {
    scene_capability: OntologyMatrix
    capability_object: OntologyMatrix
    scene_object: OntologyMatrix
  }
}

export interface OntologySelection {
  scene?: string
  capability?: string
  object?: string
}

export function matchesOntologySelection(task: Task, selection: OntologySelection): boolean {
  return (!selection.scene || task.tags.scene_domain === selection.scene)
    && (!selection.capability || task.tags.capability.includes(selection.capability))
    && (!selection.object || task.tags.object.includes(selection.object))
}
