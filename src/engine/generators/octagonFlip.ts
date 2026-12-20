import * as THREE from 'three';
import {
  DifficultyTier,
  OctagonCandidate,
  OctagonFlipProblem,
  OctagonMoveKind,
  OctagonMoveSpec,
} from '../../types/spatial';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const OCTAGON_MOVE_META: Record<
  OctagonMoveKind,
  { label: string; shortLabel: string; axis: [number, number, number]; angleRad: number }
> = {
  flip_h: {
    label: 'Flip Horizontally (left ↔ right)',
    shortLabel: 'Flip H',
    axis: [0, 1, 0],
    angleRad: Math.PI,
  },
  flip_v: {
    label: 'Flip Vertically (top ↕ bottom)',
    shortLabel: 'Flip V',
    axis: [1, 0, 0],
    angleRad: Math.PI,
  },
  flip_diag_ne: {
    label: 'Flip Across ↗ 45° Diagonal',
    shortLabel: 'Flip ↗',
    axis: [Math.SQRT1_2, Math.SQRT1_2, 0],
    angleRad: Math.PI,
  },
  flip_diag_nw: {
    label: 'Flip Across ↖ 135° Diagonal',
    shortLabel: 'Flip ↖',
    axis: [-Math.SQRT1_2, Math.SQRT1_2, 0],
    angleRad: Math.PI,
  },
  rot_cw_45: {
    label: 'Rotate 45° Clockwise',
    shortLabel: '45° CW',
    axis: [0, 0, 1],
    angleRad: -Math.PI / 4,
  },
  rot_ccw_45: {
    label: 'Rotate 45° Counter-CW',
    shortLabel: '45° CCW',
    axis: [0, 0, 1],
    angleRad: Math.PI / 4,
  },
  rot_cw_90: {
    label: 'Rotate 90° Clockwise',
    shortLabel: '90° CW',
    axis: [0, 0, 1],
    angleRad: -Math.PI / 2,
  },
  rot_ccw_90: {
    label: 'Rotate 90° Counter-CW',
    shortLabel: '90° CCW',
    axis: [0, 0, 1],
    angleRad: Math.PI / 2,
  },
};

export function moveToQuaternion(kind: OctagonMoveKind): THREE.Quaternion {
  const m = OCTAGON_MOVE_META[kind];
  return new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(m.axis[0], m.axis[1], m.axis[2]).normalize(),
    m.angleRad,
  );
}

function compassDegToVec(deg: number): THREE.Vector3 {
  const rad = (deg * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(rad), Math.cos(rad), 0);
}

function vecToCompassDeg(v: THREE.Vector3): number {
  const raw = (Math.atan2(v.x, v.y) * 180) / Math.PI;
  const snapped = Math.round(raw / 45) * 45;
  return ((snapped % 360) + 360) % 360;
}

export function simulateOctagonSequence(
  frontStartAngleDeg: number,
  backAfterHorizFlipAngleDeg: number,
  moves: OctagonMoveKind[],
): { visibleSide: 'front' | 'back'; arrowAngleDeg: number; finalQuat: THREE.Quaternion } {
  const qTotal = new THREE.Quaternion();
  for (const m of moves) {
    // World-space rigid transformation: pre-multiply qMove * qTotal
    qTotal.premultiply(moveToQuaternion(m));
  }

  const frontNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(qTotal);
  const visibleSide: 'front' | 'back' = frontNormal.z > 0 ? 'front' : 'back';

  // Front arrow in coin's initial rest frame
  const vFrontLocal = compassDegToVec(frontStartAngleDeg);
  // Back arrow in coin's initial rest frame: applying flip_h to it yields backAfterHorizFlipAngleDeg
  const vBackAfterH = compassDegToVec(backAfterHorizFlipAngleDeg);
  const vBackLocal = new THREE.Vector3(-vBackAfterH.x, vBackAfterH.y, 0);

  const activeVec = (visibleSide === 'front' ? vFrontLocal : vBackLocal)
    .clone()
    .applyQuaternion(qTotal);

  return {
    visibleSide,
    arrowAngleDeg: vecToCompassDeg(activeVec),
    finalQuat: qTotal,
  };
}

export function compassLabel(deg: number): string {
  const map: Record<number, string> = {
    0: 'N (↑)',
    45: 'NE (↗)',
    90: 'E (→)',
    135: 'SE (↘)',
    180: 'S (↓)',
    225: 'SW (↙)',
    270: 'W (←)',
    315: 'NW (↖)',
  };
  return map[((deg % 360) + 360) % 360] ?? `${deg}°`;
}

export function generateOctagonFlipProblem(
  tier: DifficultyTier,
): OctagonFlipProblem {
  const frontStartAngleDeg = tier === 1 ? 0 : pick([0, 45, 90, 270, 315]);
  // Classic Magic Octagon has a 90° offset; Tier 3-4 also introduces 45° and 135° offsets!
  const backOffsets =
    tier <= 2 ? [90, 270] : [45, 90, 135, 225, 270, 315];
  const backAfterHorizFlipAngleDeg =
    (frontStartAngleDeg + pick(backOffsets)) % 360;

  let moveKinds: OctagonMoveKind[] = [];

  if (tier === 1) {
    // 2 moves: 1 flip + 1 turn (or 2 orthogonal flips)
    const patterns: OctagonMoveKind[][] = [
      ['flip_h', 'rot_cw_90'],
      ['flip_h', 'rot_ccw_90'],
      ['flip_v', 'rot_cw_90'],
      ['rot_cw_90', 'flip_h'],
      ['rot_ccw_45', 'flip_h'],
      ['flip_h', 'flip_v'],
    ];
    moveKinds = pick(patterns);
  } else if (tier === 2) {
    // Classic Vsauce "Magic Octagon" 3-move sequences!
    const patterns: OctagonMoveKind[][] = [
      ['flip_h', 'rot_cw_45', 'flip_h'],
      ['flip_h', 'rot_ccw_45', 'flip_h'],
      ['flip_v', 'rot_cw_45', 'flip_v'],
      ['flip_h', 'rot_cw_45', 'flip_v'],
      ['rot_cw_45', 'flip_h', 'rot_cw_45'],
      ['flip_v', 'rot_ccw_90', 'flip_h'],
    ];
    moveKinds = pick(patterns);
  } else if (tier === 3) {
    // 4 compound non-commutative moves
    const flipPool: OctagonMoveKind[] = ['flip_h', 'flip_v'];
    const rotPool: OctagonMoveKind[] = [
      'rot_cw_45',
      'rot_ccw_45',
      'rot_cw_90',
      'rot_ccw_90',
    ];
    moveKinds = [
      pick(flipPool),
      pick(rotPool),
      pick(flipPool),
      pick(rotPool),
    ];
    if (Math.random() < 0.45) {
      moveKinds = [pick(rotPool), pick(flipPool), pick(rotPool), pick(flipPool)];
    }
  } else {
    // Tier 4 Master: 4–5 moves including diagonal-axis 3D flips!
    const diagFlips: OctagonMoveKind[] = ['flip_diag_ne', 'flip_diag_nw'];
    const allFlips: OctagonMoveKind[] = ['flip_h', 'flip_v', 'flip_diag_ne', 'flip_diag_nw'];
    const rotPool: OctagonMoveKind[] = [
      'rot_cw_45',
      'rot_ccw_45',
      'rot_cw_90',
      'rot_ccw_90',
    ];
    moveKinds = [
      pick(diagFlips),
      pick(rotPool),
      pick(allFlips),
      pick(rotPool),
      pick(allFlips),
    ];
  }

  const moves: OctagonMoveSpec[] = moveKinds.map((kind) => ({
    kind,
    label: OCTAGON_MOVE_META[kind].label,
    shortLabel: OCTAGON_MOVE_META[kind].shortLabel,
  }));

  const truth = simulateOctagonSequence(
    frontStartAngleDeg,
    backAfterHorizFlipAngleDeg,
    moveKinds,
  );

  // Compute the "naive intuition" trap: ignoring mirror-inversion from flips and just summing in-plane 2D turns!
  let naiveRot = 0;
  for (const m of moveKinds) {
    if (m === 'rot_cw_45') naiveRot += 45;
    if (m === 'rot_ccw_45') naiveRot -= 45;
    if (m === 'rot_cw_90') naiveRot += 90;
    if (m === 'rot_ccw_90') naiveRot -= 90;
  }
  const baseForVisible =
    truth.visibleSide === 'front'
      ? frontStartAngleDeg
      : backAfterHorizFlipAngleDeg;
  const naiveAngle = (((baseForVisible + naiveRot) % 360) + 360) % 360;

  const usedKey = new Set<string>([`${truth.visibleSide}:${truth.arrowAngleDeg}`]);
  const distractors: {
    visibleSide: 'front' | 'back';
    arrowAngleDeg: number;
    reason: string;
  }[] = [];

  const tryAdd = (
    side: 'front' | 'back',
    angle: number,
    reason: string,
  ) => {
    const norm = ((angle % 360) + 360) % 360;
    const key = `${side}:${norm}`;
    if (usedKey.has(key)) return;
    usedKey.add(key);
    distractors.push({ visibleSide: side, arrowAngleDeg: norm, reason });
  };

  // Trap 1: Naive 2D addition (the exact 91% failure mode from the Vsauce Magic Octagon!)
  tryAdd(
    truth.visibleSide,
    naiveAngle,
    'Naive 2D turn sum (ignored flip mirror-inversion)',
  );

  // Trap 2: Horizontal mirror of true angle (flipped left/right sign error)
  tryAdd(
    truth.visibleSide,
    360 - truth.arrowAngleDeg,
    'Left–right mirror inversion error after 3D flip',
  );

  // Trap 3: Opposite 180° direction on same face
  tryAdd(
    truth.visibleSide,
    truth.arrowAngleDeg + 180,
    '180° vertical inversion error',
  );

  // Trap 4: Off by ±45° or ±90° on same face
  tryAdd(
    truth.visibleSide,
    truth.arrowAngleDeg + 90,
    'Rotated 90° off true arrow heading',
  );
  tryAdd(
    truth.visibleSide,
    truth.arrowAngleDeg - 45,
    '45° spin-direction sign reversal',
  );

  // Trap 5: Wrong side parity (thought front/back flipped an odd/even count)
  const otherSide: 'front' | 'back' =
    truth.visibleSide === 'front' ? 'back' : 'front';
  tryAdd(
    otherSide,
    truth.arrowAngleDeg,
    'Miscounted total 3D flips (wrong face visible)',
  );

  const rawCandidates: OctagonCandidate[] = shuffle([
    {
      id: 'oct_correct',
      visibleSide: truth.visibleSide,
      arrowAngleDeg: truth.arrowAngleDeg,
      isCorrect: true,
      reason: `Exact 3D result: ${truth.visibleSide === 'front' ? 'Front (Ivory)' : 'Back (Charcoal)'} pointing ${compassLabel(truth.arrowAngleDeg)}`,
    },
    ...distractors.slice(0, 3).map((d, idx) => ({
      id: `oct_dist_${idx}`,
      visibleSide: d.visibleSide,
      arrowAngleDeg: d.arrowAngleDeg,
      isCorrect: false,
      reason: d.reason,
    })),
  ]);

  const correctIndex = rawCandidates.findIndex((c) => c.isCorrect);

  return {
    id: `oct_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    domain: 'octagon_flip',
    tier,
    prompt:
      tier >= 4
        ? `Follow all ${moves.length} flips and turns (including diagonal flips) in order. Which side and arrow direction end up facing you?`
        : `Start with the light front side facing you. Follow each flip and turn in order—which side and arrow direction end up facing you?`,
    frontStartAngleDeg,
    backAfterHorizFlipAngleDeg,
    moves,
    candidates: rawCandidates,
    correctIndex,
  };
}
