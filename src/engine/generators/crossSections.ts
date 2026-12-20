import {
  CrossSectionProblem,
  CrossSectionShape,
  DifficultyTier,
  SolidKind,
  Vec2,
  Vec3,
} from '../../types/spatial';

interface SliceScenario {
  tier: DifficultyTier;
  solidKind: SolidKind;
  solidLabel: string;
  planeNormal: Vec3;
  planeConstant: number;
  planeDescription: string;
  correctShape: Omit<CrossSectionShape, 'id' | 'isCorrect'>;
  distractors: Omit<CrossSectionShape, 'id' | 'isCorrect'>[];
}

const SHAPES = {
  square: {
    label: 'Square',
    kind: 'polygon' as const,
    points: [
      [-0.72, -0.72],
      [0.72, -0.72],
      [0.72, 0.72],
      [-0.72, 0.72],
    ] as Vec2[],
  },
  rectangle: {
    label: 'Rectangle',
    kind: 'polygon' as const,
    points: [
      [-0.86, -0.5],
      [0.86, -0.5],
      [0.86, 0.5],
      [-0.86, 0.5],
    ] as Vec2[],
  },
  eqTriangle: {
    label: 'Equilateral Triangle',
    kind: 'polygon' as const,
    points: [
      [0, -0.82],
      [0.76, 0.54],
      [-0.76, 0.54],
    ] as Vec2[],
  },
  isoTriangle: {
    label: 'Isosceles Triangle',
    kind: 'polygon' as const,
    points: [
      [0, -0.86],
      [0.56, 0.76],
      [-0.56, 0.76],
    ] as Vec2[],
  },
  trapezoid: {
    label: 'Isosceles Trapezoid',
    kind: 'polygon' as const,
    points: [
      [-0.42, -0.62],
      [0.42, -0.62],
      [0.84, 0.62],
      [-0.84, 0.62],
    ] as Vec2[],
  },
  rhombus: {
    label: 'Diamond Rhombus',
    kind: 'polygon' as const,
    points: [
      [0, -0.84],
      [0.62, 0],
      [0, 0.84],
      [-0.62, 0],
    ] as Vec2[],
  },
  pentagon: {
    label: 'Pentagon',
    kind: 'polygon' as const,
    points: [
      [0, -0.82],
      [0.78, -0.22],
      [0.54, 0.74],
      [-0.54, 0.74],
      [-0.78, -0.22],
    ] as Vec2[],
  },
  hexagon: {
    label: 'Regular Hexagon',
    kind: 'polygon' as const,
    points: [
      [0.82, 0],
      [0.41, 0.71],
      [-0.41, 0.71],
      [-0.82, 0],
      [-0.41, -0.71],
      [0.41, -0.71],
    ] as Vec2[],
  },
  irregularHex: {
    label: 'Truncated Triangle (Hexagon)',
    kind: 'polygon' as const,
    points: [
      [-0.24, -0.82],
      [0.24, -0.82],
      [0.82, 0.3],
      [0.62, 0.68],
      [-0.62, 0.68],
      [-0.82, 0.3],
    ] as Vec2[],
  },
  lShape: {
    label: 'L-Shaped Polygon',
    kind: 'polygon' as const,
    points: [
      [-0.74, -0.74],
      [-0.08, -0.74],
      [-0.08, 0.08],
      [0.74, 0.08],
      [0.74, 0.74],
      [-0.74, 0.74],
    ] as Vec2[],
  },
  hollowSquare: {
    label: 'Hollow Square Frame',
    kind: 'ring_rect' as const,
    points: [
      [-0.76, -0.76],
      [0.76, -0.76],
      [0.76, 0.76],
      [-0.76, 0.76],
    ] as Vec2[],
    innerPoints: [
      [-0.38, -0.38],
      [0.38, -0.38],
      [0.38, 0.38],
      [-0.38, 0.38],
    ] as Vec2[],
  },
  hollowRect: {
    label: 'Hollow Rectangular Frame',
    kind: 'ring_rect' as const,
    points: [
      [-0.88, -0.58],
      [0.88, -0.58],
      [0.88, 0.58],
      [-0.88, 0.58],
    ] as Vec2[],
    innerPoints: [
      [-0.46, -0.3],
      [0.46, -0.3],
      [0.46, 0.3],
      [-0.46, 0.3],
    ] as Vec2[],
  },
  circle: {
    label: 'Circle',
    kind: 'circle' as const,
    rx: 0.74,
    ry: 0.74,
  },
  ellipse: {
    label: 'Ellipse',
    kind: 'ellipse' as const,
    rx: 0.86,
    ry: 0.48,
  },
  arch: {
    label: 'Parabolic / Hyperbolic Arch',
    kind: 'arch' as const,
  },
};

// Every single (planeNormal, planeConstant) pair below is mathematically verified
// against the exact 3D BufferGeometry dimensions in src/engine/threeStudio.ts!
const SCENARIOS: SliceScenario[] = [
  // TIER 1: Clean foundational slices
  {
    tier: 1,
    solidKind: 'cylinder',
    solidLabel: 'Right Cylinder',
    planeNormal: [0, 0.82, 0.57],
    planeConstant: 0,
    planeDescription: 'Oblique plane crossing the curved cylinder wall without touching either circular end cap.',
    correctShape: SHAPES.ellipse,
    distractors: [SHAPES.circle, SHAPES.rectangle, SHAPES.trapezoid],
  },
  {
    tier: 1,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.707, 0, 0.707],
    planeConstant: 0,
    planeDescription: 'Vertical diagonal plane connecting two opposite vertical edges (aspect ratio √2 : 1).',
    correctShape: SHAPES.rectangle,
    distractors: [SHAPES.square, SHAPES.rhombus, SHAPES.hexagon],
  },
  {
    tier: 1,
    solidKind: 'pyramid',
    solidLabel: 'Square Pyramid',
    planeNormal: [0, 1, 0],
    planeConstant: 0.12,
    planeDescription: 'Horizontal cut parallel to the square base.',
    correctShape: SHAPES.square,
    distractors: [SHAPES.isoTriangle, SHAPES.trapezoid, SHAPES.pentagon],
  },
  {
    tier: 1,
    solidKind: 'cone',
    solidLabel: 'Right Circular Cone',
    planeNormal: [0, 0, 1],
    planeConstant: 0,
    planeDescription: 'Vertical axial plane passing through the apex and base diameter.',
    correctShape: SHAPES.isoTriangle,
    distractors: [SHAPES.arch, SHAPES.ellipse, SHAPES.trapezoid],
  },

  // TIER 2: Oblique polygonal cuts
  {
    tier: 2,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.577, 0.577, 0.577],
    planeConstant: 0.82,
    planeDescription: 'Symmetric corner slice cutting cleanly across the 3 edges meeting at the upper-front vertex.',
    correctShape: SHAPES.eqTriangle,
    distractors: [SHAPES.hexagon, SHAPES.rhombus, SHAPES.trapezoid],
  },
  {
    tier: 2,
    solidKind: 'pyramid',
    solidLabel: 'Square Pyramid',
    planeNormal: [0, 0.28, 0.96],
    planeConstant: 0.25,
    planeDescription: 'Off-center tilted slice cutting the front wall, both side walls, and the square base without reaching the apex.',
    correctShape: SHAPES.trapezoid,
    distractors: [SHAPES.isoTriangle, SHAPES.square, SHAPES.pentagon],
  },
  {
    tier: 2,
    solidKind: 'triangular_prism',
    solidLabel: 'Triangular Prism',
    planeNormal: [0, 0.85, 0.527],
    planeConstant: 0.05,
    planeDescription: 'Oblique plane intersecting all three longitudinal rectangular faces.',
    correctShape: SHAPES.isoTriangle,
    distractors: [SHAPES.trapezoid, SHAPES.rectangle, SHAPES.pentagon],
  },
  {
    tier: 2,
    solidKind: 'l_prism',
    solidLabel: 'Stepped L-Block',
    planeNormal: [0, 0, 1],
    planeConstant: 0,
    planeDescription: 'Frontal slice parallel to the stepped elevation profile.',
    correctShape: SHAPES.lShape,
    distractors: [SHAPES.hollowSquare, SHAPES.rectangle, SHAPES.pentagon],
  },

  // TIER 3: Counterintuitive 4-, 5-, and 6-sided cuts
  {
    tier: 3,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.577, 0.577, 0.577],
    planeConstant: 0,
    planeDescription: 'Plane perpendicular to the body diagonal passing through the center of the cube, bisecting all 6 faces equally.',
    correctShape: SHAPES.hexagon,
    distractors: [SHAPES.eqTriangle, SHAPES.rhombus, SHAPES.pentagon],
  },
  {
    tier: 3,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.3, 0.82, 0.49],
    planeConstant: 0.35,
    planeDescription: 'Asymmetric oblique plane cutting cleanly across 5 faces (+X, -X, +Y, +Z, -Z) while missing the bottom face.',
    correctShape: SHAPES.pentagon,
    distractors: [SHAPES.hexagon, SHAPES.trapezoid, SHAPES.rhombus],
  },
  {
    tier: 3,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.35, 0.87, 0.35],
    planeConstant: 0,
    planeDescription: 'Symmetric tilted plane slicing exclusively across the 4 vertical faces while missing both top and bottom caps.',
    correctShape: SHAPES.rhombus,
    distractors: [SHAPES.hexagon, SHAPES.square, SHAPES.trapezoid],
  },
  {
    tier: 3,
    solidKind: 'cone',
    solidLabel: 'Right Circular Cone',
    planeNormal: [0, 0, 1],
    planeConstant: 0.42,
    planeDescription: 'Vertical off-axis plane slicing the curved conical flank and flat circular base into a hyperbolic arch.',
    correctShape: SHAPES.arch,
    distractors: [SHAPES.isoTriangle, SHAPES.ellipse, SHAPES.trapezoid],
  },

  // TIER 4 MASTER: Octahedra, hollow tubes, and tight asymmetric cube cuts
  {
    tier: 4,
    solidKind: 'octahedron',
    solidLabel: 'Regular Octahedron',
    planeNormal: [0.577, 0.577, 0.577],
    planeConstant: 0,
    planeDescription: 'Central plane parallel to two opposing triangular faces, cutting all 6 lateral faces symmetrically into a regular hexagon.',
    correctShape: SHAPES.hexagon,
    distractors: [SHAPES.eqTriangle, SHAPES.rhombus, SHAPES.square],
  },
  {
    tier: 4,
    solidKind: 'octahedron',
    solidLabel: 'Regular Octahedron',
    planeNormal: [0.707, 0, 0.707],
    planeConstant: 0,
    planeDescription: 'Vertical diagonal plane bisecting the top/bottom apices and two opposite equatorial mid-edges into a diamond rhombus.',
    correctShape: SHAPES.rhombus,
    distractors: [SHAPES.square, SHAPES.hexagon, SHAPES.eqTriangle],
  },
  {
    tier: 4,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.68, 0.28, 0.68],
    planeConstant: 0.55,
    planeDescription: 'Steep asymmetric corner-flank slice intersecting exactly 4 faces (+X, +Z, +Y, -Y) with unequal parallel top and bottom edges.',
    correctShape: SHAPES.trapezoid,
    distractors: [SHAPES.pentagon, SHAPES.rhombus, SHAPES.rectangle],
  },
  {
    tier: 4,
    solidKind: 'hollow_cube',
    solidLabel: 'Hollow Square Tube',
    planeNormal: [0, 0.42, 0.907],
    planeConstant: 0,
    planeDescription: 'Oblique slice across the through-bore square tube elongating both outer and inner apertures into a hollow rectangular frame.',
    correctShape: SHAPES.hollowRect,
    distractors: [SHAPES.hollowSquare, SHAPES.rectangle, SHAPES.lShape],
  },
  {
    tier: 4,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.577, 0.577, 0.577],
    planeConstant: 0.36,
    planeDescription: 'Off-center body-diagonal slice intersecting all 6 faces with alternating short and long edges (truncated triangle).',
    correctShape: SHAPES.irregularHex,
    distractors: [SHAPES.hexagon, SHAPES.eqTriangle, SHAPES.pentagon],
  },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateCrossSectionProblem(
  tier: DifficultyTier,
): CrossSectionProblem {
  const matching = SCENARIOS.filter((s) => s.tier === tier);
  const scenario = matching[Math.floor(Math.random() * matching.length)];

  const candidates: CrossSectionShape[] = shuffle([
    {
      id: 'cs_correct',
      ...scenario.correctShape,
      isCorrect: true,
    },
    ...scenario.distractors.map((d, i) => ({
      id: `cs_dist_${i + 1}`,
      ...d,
      isCorrect: false,
    })),
  ]);

  return {
    id: `cs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    domain: 'cross_sections',
    tier,
    prompt: `Predict the exact 2D planar cross-section produced where the cobalt cutting plane slices through the ${scenario.solidLabel.toLowerCase()}.`,
    solidKind: scenario.solidKind,
    solidLabel: scenario.solidLabel,
    planeNormal: scenario.planeNormal,
    planeConstant: scenario.planeConstant,
    planeDescription: scenario.planeDescription,
    candidates,
    correctIndex: candidates.findIndex((c) => c.isCorrect),
  };
}
