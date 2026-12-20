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
  coords: [number, number][];
}

const HEXOMINO_NETS: NetTemplate[] = [
  { name: 'Cross Net (1-4-1)', coords: [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]] },
  { name: 'Offset Cross (1-4-1)', coords: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]] },
  { name: 'T-Net (1-4-1)', coords: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]] },
  { name: 'Stair Net (2-3-1)', coords: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [2, 2]] },
  { name: 'Offset Wing (2-3-1)', coords: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]] },
  { name: 'Z-Ribbon (3-3)', coords: [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]] },
  { name: 'Double Step (2-2-2)', coords: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]] },
  { name: 'Hook Net (1-3-2)', coords: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2], [3, 2]] },
];

const STANDARD_PATTERNS: FacePatternType[] = [
  'diagonal',
  'circle',
  'half',
  'corner',
  'cross',
  'bars',
];

// Zero rotational symmetry (all 4 quarter-turns look strictly distinct!)
const DIRECTIONAL_MASTER_PATTERNS: FacePatternType[] = [
  'arrow',
  'l_bracket',
  't_mark',
  'half',
  'corner',
  'diagonal',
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
  normal: Vec3;
  right: Vec3;
  down: Vec3;
}

export function foldCubeNetExact(faces: NetFaceSpec[]): FoldedFaceFrame[] {
  const byCoord = new Map<string, NetFaceSpec>();
  for (const f of faces) byCoord.set(`${f.gx},${f.gy}`, f);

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

function computeQuarterRotationForView(
  frame: FoldedFaceFrame,
  targetRight: Vec3,
  targetDown: Vec3,
): number {
  let viewRot = 0;
  if (vecEq(frame.right, targetRight) && vecEq(frame.down, targetDown)) {
    viewRot = 0;
  } else if (
    vecEq(frame.right, targetDown) &&
    vecEq(frame.down, neg(targetRight))
  ) {
    viewRot = 1;
  } else if (
    vecEq(frame.right, neg(targetRight)) &&
    vecEq(frame.down, neg(targetDown))
  ) {
    viewRot = 2;
  } else {
    viewRot = 3;
  }
  return (frame.face.rotationQuarter + viewRot) % 4;
}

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
      const rightNormal = cross(top.normal, front.normal);
      const right = frames.find((f) => vecEq(f.normal, rightNormal));
      if (!right) continue;

      const frontRot = computeQuarterRotationForView(
        front,
        right.normal,
        neg(top.normal),
      );
      const rightRot = computeQuarterRotationForView(
        right,
        neg(front.normal),
        neg(top.normal),
      );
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
        ? HEXOMINO_NETS.slice(2, 5)
        : tier === 3
          ? HEXOMINO_NETS.slice(3, 7)
          : HEXOMINO_NETS.slice(5);
  const template = netPool[Math.floor(Math.random() * netPool.length)];
  const shuffledPatterns = shuffle(
    tier >= 3 ? DIRECTIONAL_MASTER_PATTERNS : STANDARD_PATTERNS,
  );

  // Tier 1-2 give two cobalt anchor faces; Tier 3-4 are monochrome ink
  const accentIndices = tier <= 2 ? new Set<number>([0, 3]) : new Set<number>();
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

  const strictlyDirectional = new Set<FacePatternType>([
    'arrow',
    'l_bracket',
    't_mark',
    'half',
    'corner',
  ]);
  const richCorners = allValid.filter((c) => {
    const count = [c.top, c.front, c.right].filter((x) =>
      strictlyDirectional.has(x.face.pattern),
    ).length;
    return count >= (tier >= 3 ? 3 : 2);
  });
  const pool = richCorners.length > 0 ? richCorners : allValid;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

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

  if (tier >= 3) {
    // Tier 3-4 Master distractors: EVERY distractor uses legally adjacent faces —
    // errors are strictly subtle 90°/180° pattern orientation twists or chiral swaps!
    // 1. Subtle 90° rotation error on Front face
    tryAddDistractor(
      {
        top: { ...chosen.render.top },
        front: {
          ...chosen.render.front,
          rotationQuarter: (chosen.render.front.rotationQuarter + 1) % 4,
        },
        right: { ...chosen.render.right },
      },
      'Front face pattern is rotated 90° out of alignment.',
    );
    // 2. Subtle 90° or 180° rotation error on Top face
    tryAddDistractor(
      {
        top: {
          ...chosen.render.top,
          rotationQuarter: (chosen.render.top.rotationQuarter + (tier === 4 ? 1 : 2)) % 4,
        },
        front: { ...chosen.render.front },
        right: { ...chosen.render.right },
      },
      'Top face marking orientation conflicts with the folded crease.',
    );
    // 3. Subtle 90° rotation error on Right face OR chiral handedness swap
    if (tier === 4) {
      tryAddDistractor(
        {
          top: { ...chosen.render.top },
          front: { ...chosen.render.front },
          right: {
            ...chosen.render.right,
            rotationQuarter: (chosen.render.right.rotationQuarter + 3) % 4,
          },
        },
        'Right face marking is rotated 90° off from the true crease fold.',
      );
    }
    if (distractors.length < 3) {
      tryAddDistractor(
        {
          top: { ...chosen.render.top },
          front: { ...chosen.render.right },
          right: { ...chosen.render.front },
        },
        'Front and right faces have reversed 3D handedness (folded inside-out).',
      );
    }
  } else {
    // Tier 1-2 mix opposite-face, chiral swap, and rotation errors
    const oppFront = foldedFrames.find((f) =>
      vecEq(f.normal, neg(chosen.front.normal)),
    );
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
    tryAddDistractor(
      {
        top: { ...chosen.render.top },
        front: { ...chosen.render.right },
        right: { ...chosen.render.front },
      },
      'Front and right faces are mirrored relative to the folded net.',
    );
    for (const delta of [1, 2, 3]) {
      if (distractors.length >= 3) break;
      tryAddDistractor(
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
    }
  }

  // Fallback rotation tweaks if still < 3
  for (let d = 1; d <= 3 && distractors.length < 3; d++) {
    tryAddDistractor(
      {
        top: {
          ...chosen.render.top,
          rotationQuarter: (chosen.render.top.rotationQuarter + d) % 4,
        },
        front: {
          ...chosen.render.front,
          rotationQuarter: (chosen.render.front.rotationQuarter + 1) % 4,
        },
        right: { ...chosen.render.right },
      },
      'Face orientations conflict with the folded creases.',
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
      tier >= 3
        ? 'Fold the net away from you so markings stay on the outside. Watch exact directional orientations—all distractors use tricky crease rotations or mirrored folds.'
        : 'Mentally fold the 2D net away from you so the markings stay on the outside. Select the single valid 3D cube.',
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
