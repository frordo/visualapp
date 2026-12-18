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
  planeVisualPos: Vec3;
  planeVisualEuler: Vec3;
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
      [-0.86, -0.52],
      [0.86, -0.52],
      [0.86, 0.52],
      [-0.86, 0.52],
    ] as Vec2[],
  },
  eqTriangle: {
    label: 'Equilateral Triangle',
    kind: 'polygon' as const,
    points: [
      [0, -0.82],
      [0.76, 0.52],
      [-0.76, 0.52],
    ] as Vec2[],
  },
  isoTriangle: {
    label: 'Tall Isosceles Triangle',
    kind: 'polygon' as const,
    points: [
      [0, -0.86],
      [0.58, 0.76],
      [-0.58, 0.76],
    ] as Vec2[],
  },
  trapezoid: {
    label: 'Isosceles Trapezoid',
    kind: 'polygon' as const,
    points: [
      [-0.44, -0.62],
      [0.44, -0.62],
      [0.84, 0.62],
      [-0.84, 0.62],
    ] as Vec2[],
  },
  rhombus: {
    label: 'Diamond Rhombus',
    kind: 'polygon' as const,
    points: [
      [0, -0.84],
      [0.64, 0],
      [0, 0.84],
      [-0.64, 0],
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
    label: 'Parabolic Arch',
    kind: 'arch' as const,
  },
};

const SCENARIOS: SliceScenario[] = [
  // Tier 1: Clean intuitive cuts
  {
    tier: 1,
    solidKind: 'cylinder',
    solidLabel: 'Right Cylinder',
    planeNormal: [0, 0.82, 0.57],
    planeConstant: 0,
    planeVisualPos: [0, 0, 0],
    planeVisualEuler: [-0.61, 0, 0],
    planeDescription: 'Oblique plane slicing cleanly through the curved lateral wall without touching either end cap.',
    correctShape: SHAPES.ellipse,
    distractors: [SHAPES.circle, SHAPES.rectangle, SHAPES.trapezoid],
  },
  {
    tier: 1,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.707, 0, 0.707],
    planeConstant: 0,
    planeVisualPos: [0, 0, 0],
    planeVisualEuler: [0, Math.PI / 4, 0],
    planeDescription: 'Vertical plane passing straight through two opposite vertical edges along the face diagonal.',
    correctShape: SHAPES.rectangle,
    distractors: [SHAPES.square, SHAPES.rhombus, SHAPES.hexagon],
  },
  {
    tier: 1,
    solidKind: 'pyramid',
    solidLabel: 'Square Pyramid',
    planeNormal: [0, 1, 0],
    planeConstant: 0.15,
    planeVisualPos: [0, 0.15, 0],
    planeVisualEuler: [Math.PI / 2, 0, 0],
    planeDescription: 'Horizontal plane parallel to the square base cutting halfway up the pyramid.',
    correctShape: SHAPES.square,
    distractors: [SHAPES.isoTriangle, SHAPES.trapezoid, SHAPES.pentagon],
  },
  {
    tier: 1,
    solidKind: 'cone',
    solidLabel: 'Right Circular Cone',
    planeNormal: [0, 0, 1],
    planeConstant: 0,
    planeVisualPos: [0, 0, 0],
    planeVisualEuler: [0, 0, 0],
    planeDescription: 'Vertical plane passing directly through the apex and diameter of the circular base.',
    correctShape: SHAPES.isoTriangle,
    distractors: [SHAPES.arch, SHAPES.ellipse, SHAPES.trapezoid],
  },
  {
    tier: 1,
    solidKind: 'l_prism',
    solidLabel: 'Stepped L-Block',
    planeNormal: [0, 0, 1],
    planeConstant: 0,
    planeVisualPos: [0, 0, 0],
    planeVisualEuler: [0, 0, 0],
    planeDescription: 'Vertical frontal plane parallel to the front stepped elevation face.',
    correctShape: SHAPES.lShape,
    distractors: [SHAPES.square, SHAPES.rectangle, SHAPES.pentagon],
  },

  // Tier 2: Non-obvious polygonal & oblique intersections
  {
    tier: 2,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.577, 0.577, 0.577],
    planeConstant: 0.52,
    planeVisualPos: [0.3, 0.3, 0.3],
    planeVisualEuler: [-0.615, Math.PI / 4, 0],
    planeDescription: 'Symmetric corner slice cutting equally across three edges meeting at the upper-front vertex.',
    correctShape: SHAPES.eqTriangle,
    distractors: [SHAPES.hexagon, SHAPES.rhombus, SHAPES.trapezoid],
  },
  {
    tier: 2,
    solidKind: 'pyramid',
    solidLabel: 'Square Pyramid',
    planeNormal: [0, 0.32, 0.947],
    planeConstant: 0.28,
    planeVisualPos: [0, -0.1, 0.34],
    planeVisualEuler: [-0.325, 0, 0],
    planeDescription: 'Off-center tilted slice cutting through the front lateral face, both side faces, and the base without hitting the apex.',
    correctShape: SHAPES.trapezoid,
    distractors: [SHAPES.isoTriangle, SHAPES.square, SHAPES.pentagon],
  },
  {
    tier: 2,
    solidKind: 'triangular_prism',
    solidLabel: 'Triangular Prism',
    planeNormal: [0, 0.85, 0.527],
    planeConstant: 0.05,
    planeVisualPos: [0, 0.05, 0],
    planeVisualEuler: [-0.56, 0, 0],
    planeDescription: 'Tilted plane cutting cleanly through all three longitudinal faces of the prism.',
    correctShape: SHAPES.isoTriangle,
    distractors: [SHAPES.trapezoid, SHAPES.rectangle, SHAPES.pentagon],
  },
  {
    tier: 2,
    solidKind: 'cone',
    solidLabel: 'Right Circular Cone',
    planeNormal: [0, 0.88, 0.475],
    planeConstant: -0.1,
    planeVisualPos: [0, -0.1, 0],
    planeVisualEuler: [-0.49, 0, 0],
    planeDescription: 'Shallow oblique cut crossing the entire conical surface above the base rim.',
    correctShape: SHAPES.ellipse,
    distractors: [SHAPES.circle, SHAPES.arch, SHAPES.isoTriangle],
  },
  {
    tier: 2,
    solidKind: 'cylinder',
    solidLabel: 'Right Cylinder',
    planeNormal: [0, 0, 1],
    planeConstant: 0.35,
    planeVisualPos: [0, 0, 0.35],
    planeVisualEuler: [0, 0, 0],
    planeDescription: 'Vertical plane parallel to the cylinder axis, offset from the centerline.',
    correctShape: SHAPES.rectangle,
    distractors: [SHAPES.ellipse, SHAPES.arch, SHAPES.trapezoid],
  },

  // Tier 3: Classic high-transfer Sorby/Uttal counterintuitive slices
  {
    tier: 3,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.577, 0.577, 0.577],
    planeConstant: 0,
    planeVisualPos: [0, 0, 0],
    planeVisualEuler: [-0.615, Math.PI / 4, 0],
    planeDescription: 'Plane orthogonal to the main body diagonal passing directly through the center of the cube, bisecting 6 edges.',
    correctShape: SHAPES.hexagon,
    distractors: [SHAPES.eqTriangle, SHAPES.rhombus, SHAPES.square],
  },
  {
    tier: 3,
    solidKind: 'cone',
    solidLabel: 'Right Circular Cone',
    planeNormal: [0, 0, 1],
    planeConstant: 0.42,
    planeVisualPos: [0, 0, 0.42],
    planeVisualEuler: [0, 0, 0],
    planeDescription: 'Vertical plane offset from the apex, slicing cleanly through the curved flank and flat circular base.',
    correctShape: SHAPES.arch,
    distractors: [SHAPES.isoTriangle, SHAPES.ellipse, SHAPES.trapezoid],
  },
  {
    tier: 3,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.35, 0.84, 0.41],
    planeConstant: 0.14,
    planeVisualPos: [0.05, 0.12, 0.06],
    planeVisualEuler: [-0.46, 0.68, 0.18],
    planeDescription: 'Asymmetric oblique plane cutting cleanly across five faces of the cube (top, bottom, and three side walls).',
    correctShape: SHAPES.pentagon,
    distractors: [SHAPES.hexagon, SHAPES.trapezoid, SHAPES.rhombus],
  },
  {
    tier: 3,
    solidKind: 'cube',
    solidLabel: 'Architectural Cube',
    planeNormal: [0.56, 0.61, 0.56],
    planeConstant: 0.0,
    planeVisualPos: [0, 0, 0],
    planeVisualEuler: [-0.52, Math.PI / 4, 0],
    planeDescription: 'Tilted diagonal slice anchored at two opposite corners and passing across two opposite mid-edges.',
    correctShape: SHAPES.rhombus,
    distractors: [SHAPES.square, SHAPES.hexagon, SHAPES.rectangle],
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
    prompt: `Visualize the 2D planar cross-section produced where the cobalt cutting plane slices through the ${scenario.solidLabel.toLowerCase()}.`,
    solidKind: scenario.solidKind,
    solidLabel: scenario.solidLabel,
    planeNormal: scenario.planeNormal,
    planeConstant: scenario.planeConstant,
    planeVisualPos: scenario.planeVisualPos,
    planeVisualEuler: scenario.planeVisualEuler,
    planeDescription: scenario.planeDescription,
    candidates,
    correctIndex: candidates.findIndex((c) => c.isCorrect),
  };
}
