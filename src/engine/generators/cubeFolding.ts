import {
  CubeFaceRender,
  CubeFoldingProblem,
  DifficultyTier,
  FacePatternType,
  FoldedCubeView,
  NetFaceSpec,
  Vec3,
} from '../../types/spatial';

interface NetTemplate {
  name: string;
  coords: [number, number][]; // [gx, gy] where +gx is right, +gy is down in 2D SVG
}

// All classic valid hexomino cube nets (11 standard unfoldings)
const HEXOMINO_NETS: NetTemplate[] = [
  { name: 'Cross Net (1-4-1)', coords: [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]] },
  { name: 'Offset Cross (1-4-1)', coords: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]] },
  { name: 'T-Net (1-4-1)', coords: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]] },
  { name: 'Stair Net (2-3-1)', coords: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [2, 2]] },
  { name: 'Z-Ribbon (3-3)', coords: [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]] },
  { name: 'Double Step (2-2-2)', coords: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]] },
  { name: 'Offset Wing (2-3-1)', coords: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]] },
];

const PATTERNS: FacePatternType[] = [
  'diagonal',
  'circle',
  'half',
  'corner',
  'cross',
  'bars',
];

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function neg(v: Vec3): Vec3 {
  return [-v[0], -v[1], -v[2]];
}

function vecEq(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

export interface FoldedFaceFrame {
  face: NetFaceSpec;
  // Outward normal of the face on the folded cube
  normal: Vec3;
  // 3D direction of the face's local 2D +X (right) vector
  right: Vec3;
  // 3D direction of the face's local 2D +Y (down) vector
  down: Vec3;
}

/**
 * Exactly folds any connected 2D hexomino net into a 3D unit cube.
 * When folding inward ("away" from the viewer, so the printed 2D faces remain on the OUTSIDE of the cube):
 * - Root face starts on the Front (+Z): normal=(0,0,1), right=(1,0,0), down=(0,-1,0)
 * - Neighbor at (+1, 0) [Right]: folds away by 90 deg around edge => new normal=right, new right=-normal, new down=down
 * - Neighbor at (-1, 0) [Left]: new normal=-right, new right=normal, new down=down
 * - Neighbor at (0, +1) [Down]: new normal=down, new right=right, new down=-normal
 * - Neighbor at (0, -1) [Up]: new normal=-down, new right=right, new down=normal
 */
export function foldCubeNetExact(faces: NetFaceSpec[]): FoldedFaceFrame[] {
  const byCoord = new Map<string, NetFaceSpec>();
  for (const f of faces) {
    byCoord.set(`${f.gx},${f.gy}`, f);
  }

  const root = faces[0];
  const frames = new Map<number, FoldedFaceFrame>();
  frames.set(root.id, {
    face: root,
    normal: [0, 0, 1],
    right: [1, 0, 0],
    down: [0, -1, 0],
  });

  const queue: NetFaceSpec[] = [root];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curFrame = frames.get(cur.id)!;

    const neighbors: { dx: number; dy: number }[] = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];

    for (const { dx, dy } of neighbors) {
      const nb = byCoord.get(`${cur.gx + dx},${cur.gy + dy}`);
      if (!nb || frames.has(nb.id)) continue;

      let normal: Vec3;
      let right: Vec3;
      let down: Vec3;

      if (dx === 1) {
        normal = curFrame.right;
        right = neg(curFrame.normal);
        down = curFrame.down;
      } else if (dx === -1) {
        normal = neg(curFrame.right);
        right = curFrame.normal;
        down = curFrame.down;
      } else if (dy === 1) {
        normal = curFrame.down;
        right = curFrame.right;
        down = neg(curFrame.normal);
      } else {
        normal = neg(curFrame.down);
        right = curFrame.right;
        down = curFrame.normal;
      }

      frames.set(nb.id, { face: nb, normal, right, down });
      queue.push(nb);
    }
  }

  return Array.from(frames.values());
}

/**
 * Computes how many 90-degree clockwise rotations are needed when drawing `frame`
 * onto a target isometric cube face whose canonical SVG +X is `targetRight` and SVG +Y is `targetDown`.
 */
function computeQuarterRotationForView(
  frame: FoldedFaceFrame,
  targetRight: Vec3,
  targetDown: Vec3,
): number {
  // Find how frame's local (right, down) maps onto (targetRight, targetDown):
  // If frame.right == targetRight and frame.down == targetDown => 0 deg
  // If rotated 90 deg CW: original right points along targetDown => frame.right == targetDown
  // If rotated 180 deg: frame.right == -targetRight
  // If rotated 270 deg CW: frame.right == -targetDown
  let viewRot = 0;
  if (vecEq(frame.right, targetRight) && vecEq(frame.down, targetDown)) {
    viewRot = 0;
  } else if (vecEq(frame.right, targetDown) && vecEq(frame.down, neg(targetRight))) {
    viewRot = 1;
  } else if (vecEq(frame.right, neg(targetRight)) && vecEq(frame.down, neg(targetDown))) {
    viewRot = 2;
  } else {
    viewRot = 3;
  }
  return (frame.face.rotationQuarter + viewRot) % 4;
}

// All 24 valid (Top, Front, Right) corner triples of a 3D cube in right-handed space
function getAllValidCornerTriples(frames: FoldedFaceFrame[]) {
  const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];

  const results: {
    top: FoldedFaceFrame;
    front: FoldedFaceFrame;
    right: FoldedFaceFrame;
    render: Omit<FoldedCubeView, 'id' | 'isCorrect'>;
  }[] = [];

  for (const front of frames) {
    for (const top of frames) {
      if (dot(front.normal, top.normal) !== 0) continue;
      // Right-handed cube corner: right = top x front (since front=+Z, top=+Y => top x front = +X? Wait: Y x Z = +X! Yes!)
      const rightNormal = cross(top.normal, front.normal);
      const right = frames.find((f) => vecEq(f.normal, rightNormal));
      if (!right) continue;

      // Canonical 2D face orientation for isometric cube rendering:
      // Front face (facing viewer-left): +X points toward rightNormal, +Y points down (-top.normal)
      const frontRot = computeQuarterRotationForView(
        front,
        right.normal,
        neg(top.normal),
      );
      // Right face (facing viewer-right): +X points back (-front.normal), +Y points down (-top.normal)
      const rightRot = computeQuarterRotationForView(
        right,
        neg(front.normal),
        neg(top.normal),
      );
      // Top face: +X points right (right.normal), +Y points toward front (front.normal)
      const topRot = computeQuarterRotationForView(
        top,
        right.normal,
        front.normal,
      );

      results.push({
        top,
        front,
        right,
        render: {
          top: {
            pattern: top.face.pattern,
            rotationQuarter: topRot,
            accent: top.face.accent,
          },
          front: {
            pattern: front.face.pattern,
            rotationQuarter: frontRot,
            accent: front.face.accent,
          },
          right: {
            pattern: right.face.pattern,
            rotationQuarter: rightRot,
            accent: right.face.accent,
          },
        },
      });
    }
  }

  return results;
}

function viewSignature(v: {
  top: CubeFaceRender;
  front: CubeFaceRender;
  right: CubeFaceRender;
}): string {
  const norm = (f: CubeFaceRender) => {
    // Account for pattern rotational symmetry so visually identical rotations share a signature
    let r = f.rotationQuarter % 4;
    if (f.pattern === 'circle' || f.pattern === 'cross') r = 0;
    if (f.pattern === 'diagonal' || f.pattern === 'bars') r = r % 2;
    return `${f.pattern}:${r}:${f.accent ? 1 : 0}`;
  };
  return `${norm(v.top)}|${norm(v.front)}|${norm(v.right)}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateCubeFoldingProblem(
  tier: DifficultyTier,
): CubeFoldingProblem {
  const netPool =
    tier === 1
      ? HEXOMINO_NETS.slice(0, 3)
      : tier === 2
        ? HEXOMINO_NETS.slice(1, 5)
        : HEXOMINO_NETS.slice(3);
  const template = netPool[Math.floor(Math.random() * netPool.length)];
  const shuffledPatterns = shuffle(PATTERNS);

  // Pick 2 accent cobalt faces for clarity and tracking
  const accentIndices = new Set<number>([0, 3]);
  const faces: NetFaceSpec[] = template.coords.map(([gx, gy], idx) => ({
    id: idx,
    gx,
    gy,
    pattern: shuffledPatterns[idx],
    rotationQuarter: Math.floor(Math.random() * 4),
    accent: accentIndices.has(idx),
  }));

  const foldedFrames = foldCubeNetExact(faces);
  const allValid = getAllValidCornerTriples(foldedFrames);
  const validSignatures = new Set(allValid.map((v) => viewSignature(v.render)));

  // Prefer a target corner that has at least 2 asymmetric directional faces for higher rigor
  const asymmetricPatterns = new Set<FacePatternType>(['half', 'corner', 'diagonal', 'bars']);
  const richCorners = allValid.filter((c) => {
    const count = [c.top, c.front, c.right].filter((x) =>
      asymmetricPatterns.has(x.face.pattern),
    ).length;
    return count >= 2;
  });
  const chosen = (richCorners.length > 0 ? richCorners : allValid)[
    Math.floor(Math.random() * (richCorners.length > 0 ? richCorners.length : allValid.length))
  ];

  const distractors: FoldedCubeView[] = [];
  const usedSigs = new Set<string>([viewSignature(chosen.render)]);

  const tryAddDistractor = (
    candidate: Omit<FoldedCubeView, 'id' | 'isCorrect'>,
    reason: string,
  ) => {
    const sig = viewSignature(candidate);
    if (validSignatures.has(sig) || usedSigs.has(sig)) return false;
    usedSigs.add(sig);
    distractors.push({
      id: `cube_dist_${distractors.length + 1}`,
      ...candidate,
      isCorrect: false,
      reason,
    });
    return true;
  };

  // Distractor 1: Opposite face illegally placed adjacent (replace right with opposite of front)
  const oppFront = foldedFrames.find((f) => vecEq(f.normal, neg(chosen.front.normal)));
  if (oppFront) {
    tryAddDistractor(
      {
        top: { ...chosen.render.top },
        front: { ...chosen.render.front },
        right: {
          pattern: oppFront.face.pattern,
          rotationQuarter: Math.floor(Math.random() * 4),
          accent: oppFront.face.accent,
        },
      },
      'Opposite faces cannot touch on a folded cube.',
    );
  }

  // Distractor 2: Chirality swap (swap front and right faces, breaking 3D handedness)
  tryAddDistractor(
    {
      top: { ...chosen.render.top },
      front: { ...chosen.render.right },
      right: { ...chosen.render.front },
    },
    'Front and right faces are mirrored relative to the folded net.',
  );

  // Distractor 3: Pattern orientation error on one asymmetric face (rotated 90° or 180°)
  for (const delta of [1, 2, 3]) {
    if (distractors.length >= 3) break;
    const ok1 = tryAddDistractor(
      {
        top: { ...chosen.render.top },
        front: {
          ...chosen.render.front,
          rotationQuarter: (chosen.render.front.rotationQuarter + delta) % 4,
        },
        right: { ...chosen.render.right },
      },
      'The front face marking rotates into a different orientation when folded.',
    );
    if (ok1) break;
    const ok2 = tryAddDistractor(
      {
        top: {
          ...chosen.render.top,
          rotationQuarter: (chosen.render.top.rotationQuarter + delta) % 4,
        },
        front: { ...chosen.render.front },
        right: { ...chosen.render.right },
      },
      'The top face pattern orientation conflicts with the folded crease.',
    );
    if (ok2) break;
  }

  // Distractor 4 fallback: Opposite of top placed on front
  const oppTop = foldedFrames.find((f) => vecEq(f.normal, neg(chosen.top.normal)));
  if (distractors.length < 3 && oppTop) {
    tryAddDistractor(
      {
        top: { ...chosen.render.top },
        front: {
          pattern: oppTop.face.pattern,
          rotationQuarter: 0,
          accent: oppTop.face.accent,
        },
        right: { ...chosen.render.right },
      },
      'Top and front faces shown here are actually on opposite sides of the cube.',
    );
  }

  // Ensure strictly 3 distractors
  while (distractors.length < 3) {
    const f1 = foldedFrames[Math.floor(Math.random() * 6)];
    const f2 = foldedFrames[Math.floor(Math.random() * 6)];
    const f3 = foldedFrames[Math.floor(Math.random() * 6)];
    if (f1.face.id === f2.face.id || f2.face.id === f3.face.id || f1.face.id === f3.face.id) {
      continue;
    }
    tryAddDistractor(
      {
        top: { pattern: f1.face.pattern, rotationQuarter: 0, accent: f1.face.accent },
        front: { pattern: f2.face.pattern, rotationQuarter: 1, accent: f2.face.accent },
        right: { pattern: f3.face.pattern, rotationQuarter: 2, accent: f3.face.accent },
      },
      'Face adjacency or pattern orientation does not match the folded net.',
    );
  }

  const candidates: FoldedCubeView[] = shuffle([
    {
      id: 'cube_correct',
      ...chosen.render,
      isCorrect: true,
    },
    ...distractors.slice(0, 3),
  ]);

  return {
    id: `fold_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    domain: 'cube_folding',
    tier,
    prompt:
      'Mentally fold the 2D net away from you so the markings stay on the outside. Select the single valid 3D cube.',
    netName: template.name,
    faces,
    candidates,
    correctIndex: candidates.findIndex((c) => c.isCorrect),
    proofRotation: {
      topFaceId: chosen.top.face.id,
      frontFaceId: chosen.front.face.id,
      rightFaceId: chosen.right.face.id,
    },
  };
}
