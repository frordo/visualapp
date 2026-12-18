import { DomainId, DomainMeta } from '../types/spatial';

export const DOMAIN_ORDER: DomainId[] = [
  'mental_rotation',
  'cube_folding',
  'cross_sections',
  'orthographic',
  'mental_whiteboard',
  'blind_grid',
];

export const DOMAINS: Record<DomainId, DomainMeta> = {
  mental_rotation: {
    id: 'mental_rotation',
    index: '01',
    title: '3D Mental Rotation',
    shortTitle: 'Rotation',
    uttalCategory: 'Intrinsic · Dynamic',
    sourceRef: 'Shepard & Metzler (1971)',
    summary:
      'Compare asymmetric chiral 3D polycubes across calibrated angular disparities to measure rotation accuracy and angular velocity.',
    protocolNote:
      'Rotate the reference assembly holistically rather than counting individual blocks; watch the primary spine axis first.',
    timeLimitSec: { 1: 35, 2: 40, 3: 45 },
  },
  cube_folding: {
    id: 'cube_folding',
    index: '02',
    title: 'Cube Net Folding',
    shortTitle: 'Folding',
    uttalCategory: 'Intrinsic · Dynamic',
    sourceRef: 'Sorby Surface Development',
    summary:
      'Mentally fold 2D architectural hexomino nets into 3D cubes while tracking face adjacency and directional markings.',
    protocolNote:
      'Anchor one face as the front wall, fold adjacent flaps inward 90 degrees, and verify shared edge orientation.',
    timeLimitSec: { 1: 35, 2: 42, 3: 48 },
  },
  cross_sections: {
    id: 'cross_sections',
    index: '03',
    title: '3D Solid Cross-Sections',
    shortTitle: 'Slicing',
    uttalCategory: 'Intrinsic · Dynamic',
    sourceRef: 'Sorby / Uttal et al. (2013)',
    summary:
      'Predict the exact 2D planar intersection formed when a cutting plane slices through geometric solids at calibrated tilts.',
    protocolNote:
      'Count how many solid faces the cutting plane intersects—each intersected flat face contributes one edge to the polygon.',
    timeLimitSec: { 1: 30, 2: 35, 3: 40 },
  },
  orthographic: {
    id: 'orthographic',
    index: '04',
    title: 'Orthographic Projection',
    shortTitle: 'Orthographic',
    uttalCategory: 'Intrinsic · Static',
    sourceRef: 'Sorby Engineering Graphics',
    summary:
      'Translate 3D isometric stepped structures into exact flat multi-view engineering elevations with interior step seams.',
    protocolNote:
      'Project every column strictly parallel to the viewing arrow; an internal line appears wherever adjacent depths change.',
    timeLimitSec: { 1: 32, 2: 38, 3: 45 },
  },
  mental_whiteboard: {
    id: 'mental_whiteboard',
    index: '05',
    title: 'Mental Whiteboard Recall',
    shortTitle: 'Whiteboard',
    uttalCategory: 'Visual Imagery · Working Memory',
    sourceRef: 'Kosslyn / Afterimage Protocol',
    summary:
      'Inspect a blueprint grid briefly, hold the stabilized afterimage across a blank delay with optional rotation, then reconstruct it.',
    protocolNote:
      'Group cells into architectural shapes rather than isolated coordinates, and re-project the whole gestalt during the blank hold.',
    timeLimitSec: { 1: 30, 2: 35, 3: 40 },
  },
  blind_grid: {
    id: 'blind_grid',
    index: '06',
    title: 'Blind Grid Updating',
    shortTitle: 'Blind Grid',
    uttalCategory: 'Extrinsic · Dynamic',
    sourceRef: 'Spatial Updating Paradigm',
    summary:
      'Track an invisible marker moving step-by-step across a hidden coordinate grid using cardinal or egocentric turn commands.',
    protocolNote:
      'Anchor your position to the nearby structural landmarks rather than verbalizing raw row-column coordinates.',
    timeLimitSec: { 1: 25, 2: 30, 3: 35 },
  },
};

export const VIVIDNESS_LABELS: Record<number, { short: string; desc: string }> = {
  1: { short: '1 · Blank', desc: 'No visual image; relied on verbal rules or guessing' },
  2: { short: '2 · Faint', desc: 'Vague, dim outline that faded quickly' },
  3: { short: '3 · Moderate', desc: 'Recognizable shape, moderately clear' },
  4: { short: '4 · Clear', desc: 'Sharp, stable mental geometry' },
  5: { short: '5 · Vivid', desc: 'Crisp, lifelike visualization held effortlessly' },
};
