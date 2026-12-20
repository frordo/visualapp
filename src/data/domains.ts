import { DomainId, DomainMeta } from '../types/spatial';

export const DOMAIN_ORDER: DomainId[] = [
  'mental_rotation',
  'cube_folding',
  'cross_sections',
  'orthographic',
  'paper_folding',
  'perspective_taking',
  'block_assembly',
  'octagon_flip',
  'cube_rolling',
  'mental_whiteboard',
  'blind_grid',
];

export const DOMAINS: Record<DomainId, DomainMeta> = {
  mental_rotation: {
    id: 'mental_rotation',
    index: '01',
    title: '3D Block Rotation',
    shortTitle: 'Rotation',
    category: '3D shapes',
    summary:
      'Compare 3D block structures turned to different angles and spot the exact rotated match instead of mirrored or altered copies.',
    tip: 'Follow the main long arm first, then check which way the end pieces turn.',
    timeLimitSec: { 1: 35, 2: 40, 3: 45, 4: 50 },
  },
  cube_folding: {
    id: 'cube_folding',
    index: '02',
    title: 'Cube Net Folding',
    shortTitle: 'Cube folding',
    category: '3D shapes',
    summary:
      'Fold a flat 6-square net into a 3D cube in your head while tracking which faces meet and how the markings point.',
    tip: 'Pick one square as the front face, fold its neighbors back 90 degrees, and check where each mark meets the edge.',
    timeLimitSec: { 1: 35, 2: 42, 3: 48, 4: 55 },
  },
  cross_sections: {
    id: 'cross_sections',
    index: '03',
    title: '3D Solid Slicing',
    shortTitle: 'Slicing',
    category: '3D shapes',
    summary:
      'Picture the flat 2D shape you get when a plane slices straight through a 3D solid at an angle.',
    tip: 'Count how many faces of the solid the plane passes through—each flat face it touches gives the slice one straight edge.',
    timeLimitSec: { 1: 30, 2: 35, 3: 40, 4: 45 },
  },
  orthographic: {
    id: 'orthographic',
    index: '04',
    title: 'Flat Side & Top Views',
    shortTitle: 'Side views',
    category: '3D shapes',
    summary:
      'Match a 3D stepped block shape to its flat front, top, or right-side drawing with interior step lines.',
    tip: 'Look straight along the arrow; a blue line appears wherever two neighboring blocks sit at different depths.',
    timeLimitSec: { 1: 32, 2: 38, 3: 45, 4: 52 },
  },
  paper_folding: {
    id: 'paper_folding',
    index: '05',
    title: 'Paper Folding & Punches',
    shortTitle: 'Paper folds',
    category: 'Flips & turns',
    summary:
      'Follow a sequence of folds on a square sheet, see where holes are punched, and pick what the unfolded paper looks like.',
    tip: 'Unfold in reverse order—mirror the holes across the last crease first, then unfold the earlier folds one by one.',
    timeLimitSec: { 1: 30, 2: 36, 3: 44, 4: 52 },
  },
  perspective_taking: {
    id: 'perspective_taking',
    index: '06',
    title: 'Observer Viewpoint',
    shortTitle: 'Viewpoint',
    category: 'Flips & turns',
    summary:
      'Picture standing at the blue marker around a 3D board of shapes and figure out their left-to-right order and overlap.',
    tip: 'Imagine facing the board from the blue cone: spot the closest shape first, then read from left to right.',
    timeLimitSec: { 1: 30, 2: 36, 3: 42, 4: 48 },
  },
  block_assembly: {
    id: 'block_assembly',
    index: '07',
    title: 'Missing Block Piece',
    shortTitle: 'Assembly',
    category: '3D shapes',
    summary:
      'Look at a carved 3D block with a cutout and find the rotated piece that fits inside to make a solid box.',
    tip: 'Picture the empty cutout itself as a solid shape, then turn it around until it matches one of the four options.',
    timeLimitSec: { 1: 35, 2: 42, 3: 48, 4: 56 },
  },
  octagon_flip: {
    id: 'octagon_flip',
    index: '08',
    title: 'Octagon Flip & Turn',
    shortTitle: 'Octagon flip',
    category: 'Flips & turns',
    summary:
      'Follow a two-sided octagon with arrows on both sides through a series of 3D flips and 45-degree turns.',
    tip: 'Flipping left-to-right or top-to-bottom switches which side faces you and mirrors the arrow direction.',
    timeLimitSec: { 1: 30, 2: 38, 3: 46, 4: 55 },
  },
  cube_rolling: {
    id: 'cube_rolling',
    index: '09',
    title: 'Rolling Die Path',
    shortTitle: 'Rolling die',
    category: 'Flips & turns',
    summary:
      'Roll a standard numbered die step by step along a path on a grid and predict which faces end up facing out.',
    tip: 'Opposite faces on a standard die always add up to 7 (1-6, 2-5, 3-4). Two side faces stay put during any straight roll.',
    timeLimitSec: { 1: 32, 2: 38, 3: 46, 4: 56 },
  },
  mental_whiteboard: {
    id: 'mental_whiteboard',
    index: '10',
    title: 'Grid Memory & Transform',
    shortTitle: 'Grid memory',
    category: 'Memory & grids',
    summary:
      'Look at a pattern on a grid, keep it in mind while the grid hides, rotate or mirror it if asked, and draw it back.',
    tip: 'Group neighboring squares into simple shapes like Ls or corners instead of memorizing each square separately.',
    timeLimitSec: { 1: 30, 2: 35, 3: 40, 4: 48 },
  },
  blind_grid: {
    id: 'blind_grid',
    index: '11',
    title: 'Hidden Grid Path',
    shortTitle: 'Hidden grid',
    category: 'Memory & grids',
    summary:
      'Remember a starting square on a grid, follow a series of moves while the board is hidden, and click where you land.',
    tip: 'Picture the path moving square by square relative to the gray diamond markers.',
    timeLimitSec: { 1: 25, 2: 30, 3: 35, 4: 42 },
  },
};
