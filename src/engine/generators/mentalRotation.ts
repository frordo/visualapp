import * as THREE from 'three';
import {
  DifficultyTier,
  MentalRotationProblem,
  RotationCandidate,
  Vec3,
} from '../../types/spatial';

// All 24 proper rotations of the cube group SO(3) acting on integer voxel coordinates
const ROTATIONS_24: ((v: Vec3) => Vec3)[] = (() => {
  const dirs: Vec3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const fns: ((v: Vec3) => Vec3)[] = [];
  for (const xAxis of dirs) {
    for (const yAxis of dirs) {
      if (dot(xAxis, yAxis) !== 0) continue;
      const zAxis = cross(xAxis, yAxis);
      fns.push(([x, y, z]) => [
        x * xAxis[0] + y * yAxis[0] + z * zAxis[0],
        x * xAxis[1] + y * yAxis[1] + z * zAxis[1],
        x * xAxis[2] + y * yAxis[2] + z * zAxis[2],
      ]);
    }
  }
  return fns;
})();

function normalizeKey(voxels: Vec3[]): string {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  for (const [x, y, z] of voxels) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
  }
  return voxels
    .map(([x, y, z]) => `${x - minX},${y - minY},${z - minZ}`)
    .sort()
    .join('|');
}

function canonicalRotationSignature(voxels: Vec3[]): string {
  let best = '';
  for (const rot of ROTATIONS_24) {
    const key = normalizeKey(voxels.map(rot));
    if (best === '' || key < best) {
      best = key;
    }
  }
  return best;
}

function mirrorVoxels(voxels: Vec3[]): Vec3[] {
  return voxels.map(([x, y, z]) => [-x, y, z]);
}

function isChiral(voxels: Vec3[]): boolean {
  return (
    canonicalRotationSignature(voxels) !==
    canonicalRotationSignature(mirrorVoxels(voxels))
  );
}

function centerVoxels(voxels: Vec3[]): Vec3[] {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const [x, y, z] of voxels) {
    sx += x;
    sy += y;
    sz += z;
  }
  const n = voxels.length;
  const cx = sx / n;
  const cy = sy / n;
  const cz = sz / n;
  return voxels.map(([x, y, z]) => [x - cx, y - cy, z - cz]);
}

const CARDINAL_DIRS: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function generateChiralPolycube(tier: DifficultyTier): Vec3[] {
  const segmentCounts =
    tier === 1 ? [3, 2, 2, 2] : tier === 2 ? [3, 2, 3, 2] : [3, 3, 2, 2, 2];

  for (let attempt = 0; attempt < 120; attempt++) {
    const occupied = new Set<string>(['0,0,0']);
    const voxels: Vec3[] = [[0, 0, 0]];
    let cur: Vec3 = [0, 0, 0];
    let prevAxis = -1;
    let valid = true;

    for (let s = 0; s < segmentCounts.length; s++) {
      const len = segmentCounts[s];
      // Choose an orthogonal axis distinct from previous axis
      const axisCandidates = [0, 1, 2].filter((a) => a !== prevAxis);
      const axis =
        axisCandidates[Math.floor(Math.random() * axisCandidates.length)];
      const sign = Math.random() < 0.5 ? 1 : -1;
      const step: Vec3 = [0, 0, 0];
      step[axis] = sign;

      let okStep = true;
      const proposed: Vec3[] = [];
      let probe: Vec3 = [...cur];
      for (let k = 0; k < len; k++) {
        probe = [probe[0] + step[0], probe[1] + step[1], probe[2] + step[2]];
        const key = `${probe[0]},${probe[1]},${probe[2]}`;
        if (occupied.has(key)) {
          okStep = false;
          break;
        }
        proposed.push(probe);
      }

      if (!okStep) {
        valid = false;
        break;
      }

      for (const p of proposed) {
        occupied.add(`${p[0]},${p[1]},${p[2]}`);
        voxels.push(p);
      }
      cur = proposed[proposed.length - 1];
      prevAxis = axis;
    }

    if (valid && isChiral(voxels)) {
      return voxels;
    }
  }

  // Fallback mathematically verified chiral Shepard-Metzler polycube
  return [
    [0, 0, 0],
    [1, 0, 0],
    [2, 0, 0],
    [2, 1, 0],
    [2, 2, 0],
    [2, 2, 1],
    [2, 2, 2],
    [0, 0, -1],
    [0, -1, -1],
  ];
}

function generateStructuralDistractor(
  baseVoxels: Vec3[],
  forbiddenSigs: Set<string>,
): Vec3[] {
  for (let attempt = 0; attempt < 80; attempt++) {
    const mutated = baseVoxels.map((v) => [...v] as Vec3);
    // Remove last cube and attach a new arm cube on a different neighbor
    const dropEnd = Math.random() < 0.5;
    if (dropEnd) {
      mutated.pop();
    } else {
      mutated.shift();
    }
    const occupied = new Set(mutated.map(([x, y, z]) => `${x},${y},${z}`));
    const anchor =
      mutated[Math.floor(Math.random() * mutated.length)];
    const dir =
      CARDINAL_DIRS[Math.floor(Math.random() * CARDINAL_DIRS.length)];
    const candidate: Vec3 = [
      anchor[0] + dir[0],
      anchor[1] + dir[1],
      anchor[2] + dir[2],
    ];
    const cKey = `${candidate[0]},${candidate[1]},${candidate[2]}`;
    if (occupied.has(cKey)) continue;
    mutated.push(candidate);

    const sig = canonicalRotationSignature(mutated);
    if (!forbiddenSigs.has(sig)) {
      forbiddenSigs.add(sig);
      return mutated;
    }
  }

  // Fallback structural change: add orthogonal cube at tip
  const fallback = [...baseVoxels.slice(0, -1)];
  const tip = fallback[fallback.length - 1];
  fallback.push([tip[0], tip[1] + 1, tip[2]]);
  return fallback;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateMentalRotationProblem(
  tier: DifficultyTier,
  forcedAngleDeg?: number,
): MentalRotationProblem {
  const rawVoxels = generateChiralPolycube(tier);
  const baseSig = canonicalRotationSignature(rawVoxels);
  const mirroredRaw = mirrorVoxels(rawVoxels);
  const mirrorSig = canonicalRotationSignature(mirroredRaw);

  const forbiddenSigs = new Set<string>([baseSig, mirrorSig]);
  const struct1Raw = generateStructuralDistractor(rawVoxels, forbiddenSigs);
  const struct2Raw = generateStructuralDistractor(rawVoxels, forbiddenSigs);

  const anglePool =
    tier === 1
      ? [45, 60, 90]
      : tier === 2
        ? [60, 90, 120, 150]
        : [90, 120, 150, 180];
  const angularDisparityDeg =
    forcedAngleDeg ??
    anglePool[Math.floor(Math.random() * anglePool.length)];

  // Reference orientation: pleasing architectural oblique view
  const refEuler = new THREE.Euler(0.42, 0.62, 0.14, 'XYZ');
  const refQuat = new THREE.Quaternion().setFromEuler(refEuler);

  // Calibrated rotation axis (primarily Y-axis with slight elevation tilt for Tier 2-3)
  const rotAxis =
    tier === 1
      ? new THREE.Vector3(0, 1, 0)
      : tier === 2
        ? new THREE.Vector3(0.25, 0.94, 0.22).normalize()
        : new THREE.Vector3(0.45, 0.78, -0.43).normalize();

  const deltaQuat = new THREE.Quaternion().setFromAxisAngle(
    rotAxis,
    THREE.MathUtils.degToRad(angularDisparityDeg),
  );
  const targetQuat = deltaQuat.clone().multiply(refQuat);
  const targetEuler = new THREE.Euler().setFromQuaternion(targetQuat, 'XYZ');

  const makeDistEuler = (angleOffsetDeg: number): Vec3 => {
    const q = new THREE.Quaternion()
      .setFromAxisAngle(
        new THREE.Vector3(0.3, 0.9, 0.3).normalize(),
        THREE.MathUtils.degToRad(angleOffsetDeg),
      )
      .multiply(refQuat);
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    return [e.x, e.y, e.z];
  };

  const centeredRef = centerVoxels(rawVoxels);
  const candidates: RotationCandidate[] = shuffle([
    {
      id: 'cand_target',
      voxels: centeredRef,
      eulerRad: [targetEuler.x, targetEuler.y, targetEuler.z],
      isCorrect: true,
      distractorType: 'target',
    },
    {
      id: 'cand_mirror',
      voxels: centerVoxels(mirroredRaw),
      eulerRad: makeDistEuler(angularDisparityDeg + 20),
      isCorrect: false,
      distractorType: 'mirror',
    },
    {
      id: 'cand_struct_1',
      voxels: centerVoxels(struct1Raw),
      eulerRad: makeDistEuler(angularDisparityDeg - 35),
      isCorrect: false,
      distractorType: 'structural',
    },
    {
      id: 'cand_struct_2',
      voxels: centerVoxels(struct2Raw),
      eulerRad: makeDistEuler(angularDisparityDeg + 65),
      isCorrect: false,
      distractorType: 'structural',
    },
  ]);

  const correctIndex = candidates.findIndex((c) => c.isCorrect);

  return {
    id: `mrt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    domain: 'mental_rotation',
    tier,
    prompt:
      'Identify the single assembly that is an exact 3D rigid rotation of the reference solid (not a mirror image or altered shape).',
    referenceVoxels: centeredRef,
    referenceEulerRad: [refEuler.x, refEuler.y, refEuler.z],
    angularDisparityDeg,
    targetQuaternion: [
      targetQuat.x,
      targetQuat.y,
      targetQuat.z,
      targetQuat.w,
    ],
    candidates,
    correctIndex,
  };
}
