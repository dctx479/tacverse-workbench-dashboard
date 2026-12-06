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

export {matchesOntologySelection, type OntologySelection} from '@/lib/ontology.mjs'
