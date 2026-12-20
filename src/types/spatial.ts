export type DomainId =
  | 'mental_rotation'
  | 'cube_folding'
  | 'cross_sections'
  | 'orthographic'
  | 'paper_folding'
  | 'perspective_taking'
  | 'block_assembly'
  | 'octagon_flip'
  | 'cube_rolling'
  | 'mental_whiteboard'
  | 'blind_grid';

export type DifficultyTier = 1 | 2 | 3 | 4;

export type AppView =
  | 'benchmarks'
  | 'drills'
  | 'analytics'
  | 'active_benchmark'
  | 'active_drill';

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

export interface DomainMeta {
  id: DomainId;
  index: string;
  title: string;
  shortTitle: string;
  category: string;
  summary: string;
  tip: string;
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
  showAnchorCube: boolean;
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
  | 'bars'
  | 'arrow'
  | 'l_bracket'
  | 't_mark';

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
  | 'l_prism'
  | 'octahedron'
  | 'hollow_cube';

export interface CrossSectionShape {
  id: string;
  label: string;
  kind: 'polygon' | 'circle' | 'ellipse' | 'arch' | 'ring_rect';
  points?: Vec2[]; // normalized in [-1, 1]
  innerPoints?: Vec2[]; // for hollow cross-sections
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
  planeDescription: string; // Shown ONLY in post-trial proof so it never spoils the question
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
  | 'mirror_v'
  | 'rotate_180'
  | 'rot90_then_mirror_h'
  | 'mirror_h_then_rot90';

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

// 7. Paper Folding & Hole Punching (ETS VZ-2)
export type PaperHoleShape = 'circle' | 'square' | 'diamond';

export interface PaperHole {
  x: number; // normalized [0, 1]
  y: number; // normalized [0, 1]
  shape: PaperHoleShape;
}

export interface PaperFoldStep {
  lineA: Vec2; // normalized [0, 1]^2
  lineB: Vec2;
  foldFromSide: 1 | -1; // sign of cross(B-A, P-A) that folds over
  movingFlap: Vec2[]; // polygon of flap being folded away
  foldedRegion: Vec2[]; // resulting stacked sheet polygon after fold
  arrowFrom: Vec2;
  arrowTo: Vec2;
  label: string;
}

export interface PaperFoldingCandidate {
  id: string;
  holes: PaperHole[];
  isCorrect: boolean;
  reason?: string;
}

export interface PaperFoldingProblem {
  id: string;
  domain: 'paper_folding';
  tier: DifficultyTier;
  prompt: string;
  folds: PaperFoldStep[];
  punches: PaperHole[];
  unfoldStages: PaperHole[][]; // length = folds.length + 1 (0 = folded packet, last = fully unfolded)
  candidates: PaperFoldingCandidate[];
  correctIndex: number;
}

// 8. 3D Perspective Taking (Hegarty & Waller PTSOT / Three-Mountains)
export type LandmarkKind =
  | 'cylinder'
  | 'pyramid'
  | 'cube_arch'
  | 'hex_prism'
  | 'sphere_pedestal';

export interface PerspectiveLandmark {
  id: string;
  kind: LandmarkKind;
  label: string;
  colorHex: string;
  x: number; // world X on circular board
  z: number; // world Z on circular board
  height: number;
  radius: number;
}

export interface ProjectedLandmark2D {
  id: string;
  kind: LandmarkKind;
  colorHex: string;
  u: number; // horizontal screen coordinate in [-1, 1]
  baseY: number; // normalized vertical base [0..1]
  topY: number; // normalized vertical top [0..1]
  halfWidth: number; // projected half-width in screen units
  depth: number; // distance from observer camera (larger = farther back)
}

export interface PerspectiveViewCandidate {
  id: string;
  items: ProjectedLandmark2D[]; // sorted farthest-to-nearest for exact painter's occlusion
  isCorrect: boolean;
  reason?: string;
}

export interface PerspectiveTakingProblem {
  id: string;
  domain: 'perspective_taking';
  tier: DifficultyTier;
  prompt: string;
  landmarks: PerspectiveLandmark[];
  observerAzimuthDeg: number;
  observerElevationDeg: number;
  overviewAzimuthDeg: number;
  candidates: PerspectiveViewCandidate[];
  correctIndex: number;
}

// 9. 3D Block Assembly & Interlocking Complement (Mental Synthesis)
export interface AssemblyCandidate {
  id: string;
  voxels: Vec3[]; // centered voxels for thumbnail
  eulerRad: Vec3;
  isCorrect: boolean;
  distractorType: 'exact_fit' | 'mirror' | 'voxel_shift' | 'extra_voxel';
}

export interface BlockAssemblyProblem {
  id: string;
  domain: 'block_assembly';
  tier: DifficultyTier;
  prompt: string;
  bounds: Vec3; // [W, H, D] of target complete cuboid
  baseVoxels: Vec3[]; // carved ivory solid inside [0..W-1, 0..H-1, 0..D-1]
  pieceVoxels: Vec3[]; // exact missing complement piece in solved coordinates
  pieceInitialEulerRad: Vec3; // initial rotated pose of winning piece in 3D proof
  candidates: AssemblyCandidate[];
  correctIndex: number;
}

// 10. Octagon Flip & Turn (Vsauce "Magic Octagon" / Dihedral 3D Flip Tracking)
export type OctagonMoveKind =
  | 'flip_h' // 180° around vertical Y axis (turn over left-to-right like a book page)
  | 'flip_v' // 180° around horizontal X axis (turn over top-to-bottom)
  | 'flip_diag_ne' // 180° around ↗ 45° diagonal axis
  | 'flip_diag_nw' // 180° around ↖ 135° diagonal axis
  | 'rot_cw_45'
  | 'rot_ccw_45'
  | 'rot_cw_90'
  | 'rot_ccw_90';

export interface OctagonMoveSpec {
  kind: OctagonMoveKind;
  label: string;
  shortLabel: string;
}

export interface OctagonCandidate {
  id: string;
  visibleSide: 'front' | 'back';
  arrowAngleDeg: number; // 0=N (up), 45=NE, 90=E, 135=SE, 180=S, 225=SW, 270=W, 315=NW
  isCorrect: boolean;
  reason?: string;
}

export interface OctagonFlipProblem {
  id: string;
  domain: 'octagon_flip';
  tier: DifficultyTier;
  prompt: string;
  /** Starting arrow angle on Front face (always facing viewer at start, 0=N) */
  frontStartAngleDeg: number;
  /** Back arrow angle as seen if you do a single Horizontal Flip (book-page flip) from start */
  backAfterHorizFlipAngleDeg: number;
  moves: OctagonMoveSpec[];
  candidates: OctagonCandidate[];
  correctIndex: number;
}

// 11. 3D Rolling Cube Tracking (Non-Commutative SO(3) Tumble & Holonomy)
export type RollDir = 'N' | 'S' | 'E' | 'W';

export interface RollingCubeFaceState {
  top: number; // 1..6 pip value on top face
  front: number; // 1..6 pip value on front (+Z) face
  right: number; // 1..6 pip value on right (+X) face
}

export interface CubeRollingCandidate {
  id: string;
  top: number;
  front: number;
  right: number;
  showFullTriad: boolean; // Tiers 1-2 test Top face only; Tiers 3-4 test full Top+Front+Right 3D pose!
  isCorrect: boolean;
  reason?: string;
}

export interface CubeRollingProblem {
  id: string;
  domain: 'cube_rolling';
  tier: DifficultyTier;
  prompt: string;
  gridSize: number;
  startCell: [number, number]; // [row, col]
  pathCells: [number, number][]; // includes startCell through finalCell
  moves: RollDir[];
  initialState: RollingCubeFaceState;
  candidates: CubeRollingCandidate[];
  correctIndex: number;
}

export type SpatialProblem =
  | MentalRotationProblem
  | CubeFoldingProblem
  | CrossSectionProblem
  | OrthographicProblem
  | PaperFoldingProblem
  | PerspectiveTakingProblem
  | BlockAssemblyProblem
  | OctagonFlipProblem
  | CubeRollingProblem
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
