export type DomainId =
  | 'mental_rotation'
  | 'cube_folding'
  | 'cross_sections'
  | 'orthographic'
  | 'mental_whiteboard'
  | 'blind_grid';

export type DifficultyTier = 1 | 2 | 3;

export type AppView =
  | 'benchmarks'
  | 'drills'
  | 'analytics'
  | 'science'
  | 'active_benchmark'
  | 'active_drill';

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

export interface DomainMeta {
  id: DomainId;
  index: string;
  title: string;
  shortTitle: string;
  uttalCategory: string;
  sourceRef: string;
  summary: string;
  protocolNote: string;
  timeLimitSec: Record<DifficultyTier, number>;
}

// 1. 3D Mental Rotation (Shepard & Metzler / MRT)
export interface RotationCandidate {
  id: string;
  voxels: Vec3[];
  eulerRad: Vec3;
  isCorrect: boolean;
  distractorType: 'target' | 'mirror' | 'structural';
}

export interface MentalRotationProblem {
  id: string;
  domain: 'mental_rotation';
  tier: DifficultyTier;
  prompt: string;
  referenceVoxels: Vec3[];
  referenceEulerRad: Vec3;
  angularDisparityDeg: number;
  targetQuaternion: [number, number, number, number];
  candidates: RotationCandidate[];
  correctIndex: number;
}

// 2. Cube Net & Surface Folding (Sorby / Paper Folding)
export type FacePatternType =
  | 'diagonal'
  | 'circle'
  | 'half'
  | 'corner'
  | 'cross'
  | 'bars';

export interface NetFaceSpec {
  id: number;
  gx: number;
  gy: number;
  pattern: FacePatternType;
  rotationQuarter: number; // 0, 1, 2, 3 (90 deg clockwise steps in 2D net)
  accent: boolean;
}

export interface CubeFaceRender {
  pattern: FacePatternType;
  rotationQuarter: number;
  accent: boolean;
}

export interface FoldedCubeView {
  id: string;
  top: CubeFaceRender;
  front: CubeFaceRender;
  right: CubeFaceRender;
  isCorrect: boolean;
  reason?: string;
}

export interface CubeFoldingProblem {
  id: string;
  domain: 'cube_folding';
  tier: DifficultyTier;
  prompt: string;
  netName: string;
  faces: NetFaceSpec[];
  candidates: FoldedCubeView[];
  correctIndex: number;
  proofRotation: {
    topFaceId: number;
    frontFaceId: number;
    rightFaceId: number;
  };
}

// 3. 3D Cross-Sections (Sorby Slicing Planes)
export type SolidKind =
  | 'cube'
  | 'pyramid'
  | 'cylinder'
  | 'cone'
  | 'triangular_prism'
  | 'l_prism';

export interface CrossSectionShape {
  id: string;
  label: string;
  kind: 'polygon' | 'circle' | 'ellipse' | 'arch';
  points?: Vec2[]; // normalized in [-1, 1]
  rx?: number;
  ry?: number;
  isCorrect: boolean;
}

export interface CrossSectionProblem {
  id: string;
  domain: 'cross_sections';
  tier: DifficultyTier;
  prompt: string;
  solidKind: SolidKind;
  solidLabel: string;
  planeNormal: Vec3;
  planeConstant: number;
  planeVisualPos: Vec3;
  planeVisualEuler: Vec3;
  planeDescription: string;
  candidates: CrossSectionShape[];
  correctIndex: number;
}

// 4. Orthographic Multi-View Projection (Sorby Engineering Graphics)
export type OrthoViewAxis = 'front' | 'top' | 'right';

export interface OrthoProjectionGrid {
  id: string;
  cols: number;
  rows: number;
  cells: number[][]; // depth value (0 = empty, >0 = visible depth layer)
  isCorrect: boolean;
}

export interface OrthographicProblem {
  id: string;
  domain: 'orthographic';
  tier: DifficultyTier;
  prompt: string;
  axis: OrthoViewAxis;
  gridSize: number;
  voxels: Vec3[];
  candidates: OrthoProjectionGrid[];
  correctIndex: number;
}

// 5. Mental Whiteboard: Afterimage Hold & Reconstruct
export type WhiteboardTransform =
  | 'identity'
  | 'rotate_90_cw'
  | 'rotate_90_ccw'
  | 'mirror_h'
  | 'rotate_180';

export interface MentalWhiteboardProblem {
  id: string;
  domain: 'mental_whiteboard';
  tier: DifficultyTier;
  prompt: string;
  gridSize: number;
  inspectDurationMs: number;
  holdDurationMs: number;
  transform: WhiteboardTransform;
  transformLabel: string;
  sourceCells: [number, number][]; // [row, col]
  targetCells: [number, number][]; // [row, col] after transform
}

// 6. Blind Grid Spatial Updating (Extrinsic-Dynamic)
export type CardinalHeading = 0 | 1 | 2 | 3; // 0=N, 1=E, 2=S, 3=W

export interface GridMoveStep {
  instruction: string;
  from: [number, number];
  to: [number, number];
  headingAfter: CardinalHeading;
}

export interface BlindGridProblem {
  id: string;
  domain: 'blind_grid';
  tier: DifficultyTier;
  prompt: string;
  gridSize: number;
  egocentric: boolean;
  startPos: [number, number]; // [row, col]
  startHeading: CardinalHeading;
  landmarks: [number, number][];
  steps: GridMoveStep[];
  targetPos: [number, number];
  inspectDurationMs: number;
  stepIntervalMs: number;
}

export type SpatialProblem =
  | MentalRotationProblem
  | CubeFoldingProblem
  | CrossSectionProblem
  | OrthographicProblem
  | MentalWhiteboardProblem
  | BlindGridProblem;

// Psychometric Trial & Benchmark Records
export interface TrialRecord {
  id: string;
  domain: DomainId;
  tier: DifficultyTier;
  correct: boolean;
  partialScore: number; // 0..1 (IoU for whiteboard, 0 or 1 for MCQ/grid)
  reactionTimeMs: number;
  timeLimitMs: number;
  timedOut: boolean;
  angularDisparityDeg?: number;
  vividnessRating?: number; // 1..5 subjective clarity (VVIQ-inspired)
  timestamp: string;
}

export interface DomainBenchmarkSummary {
  domain: DomainId;
  trials: number;
  accuracy: number; // 0..1
  avgReactionMs: number;
  subScore: number; // 0..100
}

export interface BenchmarkSession {
  id: string;
  completedAt: string;
  durationSec: number;
  compositeScore: number; // 0..100
  overallAccuracy: number; // 0..1
  avgReactionMs: number;
  rotationVelocityDegPerSec: number | null;
  rotationRegressionR2: number | null;
  calibrationError: number | null; // MAE between vividness/5 and accuracy
  domainSummaries: Record<DomainId, DomainBenchmarkSummary>;
  trials: TrialRecord[];
}

export interface AdaptiveDomainState {
  currentTier: DifficultyTier;
  recentOutcomes: boolean[];
  totalCompleted: number;
}

export interface UserPreferences {
  collectVividness: boolean;
  audioFeedback: boolean;
}

export interface OrthogonStore {
  version: 1;
  benchmarks: BenchmarkSession[];
  practiceTrials: TrialRecord[];
  adaptive: Record<DomainId, AdaptiveDomainState>;
  preferences: UserPreferences;
}
