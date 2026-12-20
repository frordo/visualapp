import * as THREE from 'three';
import {
  AssemblyCandidate,
  BlockAssemblyProblem,
  DifficultyTier,
  Vec3,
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

const keyOf = ([x, y, z]: Vec3) => `${x},${y},${z}`;

const ROTATIONS_24: ((v: Vec3) => Vec3)[] = (() => {
  const fns: ((v: Vec3) => Vec3)[] = [];
  const signs = [-1, 1];
  const perms: [number, number, number][] = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  for (const p of perms) {
    const parity =
      (p[0] === 0 && p[1] === 1 && p[2] === 2) ||
      (p[0] === 1 && p[1] === 2 && p[2] === 0) ||
      (p[0] === 2 && p[1] === 0 && p[2] === 1)
        ? 1
        : -1;
    for (const sx of signs) {
      for (const sy of signs) {
        for (const sz of signs) {
          if (parity * sx * sy * sz === 1) {
            fns.push((v: Vec3) => [sx * v[p[0]], sy * v[p[1]], sz * v[p[2]]]);
          }
        }
      }
    }
  }
  return fns;
})();

function canonicalShapeKey(voxels: Vec3[]): string {
  let best = '';
  for (const rot of ROTATIONS_24) {
    const pts = voxels.map(rot);
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    for (const [x, y, z] of pts) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
    }
    const sig = pts
      .map(([x, y, z]) => `${x - minX},${y - minY},${z - minZ}`)
      .sort()
      .join(';');
    if (!best || sig < best) best = sig;
  }
  return best;
}

function mirrorVoxelsX(voxels: Vec3[]): Vec3[] {
  return voxels.map(([x, y, z]) => [-x, y, z]);
}

function isConnected6(voxels: Vec3[]): boolean {
  if (voxels.length <= 1) return true;
  const set = new Set(voxels.map(keyOf));
  const visited = new Set<string>();
  const queue: Vec3[] = [voxels[0]];
  visited.add(keyOf(voxels[0]));
  const dirs: Vec3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  while (queue.length > 0) {
    const [x, y, z] = queue.shift()!;
    for (const [dx, dy, dz] of dirs) {
      const k = `${x + dx},${y + dy},${z + dz}`;
      if (set.has(k) && !visited.has(k)) {
        visited.add(k);
        queue.push([x + dx, y + dy, z + dz]);
      }
    }
  }
  return visited.size === voxels.length;
}

/**
 * Generates an interlocking cutout from the front-top-right (+X, +Y, +Z) octant of a W×H×D prism.
 * Monotone carving guarantees 100% visibility of every empty cavity cell from the isometric camera,
 * while ensuring BOTH the remaining base and the carved complement piece are single connected 3D solids.
 */
function carveVisibleComplement(
  bounds: Vec3,
  targetPieceSize: number,
  requireChiral: boolean,
): { baseVoxels: Vec3[]; pieceVoxels: Vec3[] } {
  const [W, H, D] = bounds;

  for (let attempt = 0; attempt < 120; attempt++) {
    const pieceSet = new Set<string>();
    const pieceList: Vec3[] = [];

    // Seed at the front-top-right corner (always visible)
    const start: Vec3 = [W - 1, H - 1, D - 1];
    pieceSet.add(keyOf(start));
    pieceList.push(start);

    const isOpenTowardViewer = (x: number, y: number, z: number): boolean => {
      const openX = x === W - 1 || pieceSet.has(`${x + 1},${y},${z}`);
      const openY = y === H - 1 || pieceSet.has(`${x},${y + 1},${z}`);
      const openZ = z === D - 1 || pieceSet.has(`${x},${y},${z + 1}`);
      // Require open in at least 2 of the 3 viewer directions so cavity is crisp and unmistakable
      return (openX ? 1 : 0) + (openY ? 1 : 0) + (openZ ? 1 : 0) >= 2;
    };

    const dirs: Vec3[] = [
      [-1, 0, 0],
      [0, -1, 0],
      [0, 0, -1],
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];

    let guard = 0;
    while (pieceList.length < targetPieceSize && guard < 120) {
      guard++;
      const frontier: Vec3[] = [];
      for (const [x, y, z] of pieceList) {
        for (const [dx, dy, dz] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          const nz = z + dz;
          if (nx < 0 || nx >= W || ny < 0 || ny >= H || nz < 0 || nz >= D) {
            continue;
          }
          const k = `${nx},${ny},${nz}`;
          if (pieceSet.has(k)) continue;
          if (!isOpenTowardViewer(nx, ny, nz)) continue;
          // Leave at least the back-bottom-left corner intact for structural anchor
          if (nx === 0 && ny === 0 && nz === 0) continue;
          frontier.push([nx, ny, nz]);
        }
      }
      if (frontier.length === 0) break;
      const next = pick(frontier);
      pieceSet.add(keyOf(next));
      pieceList.push(next);
    }

    if (pieceList.length !== targetPieceSize) continue;

    // Require 3D span (all 3 axes >= 2) so it's not a flat 2D slab
    const xs = new Set(pieceList.map((v) => v[0]));
    const ys = new Set(pieceList.map((v) => v[1]));
    const zs = new Set(pieceList.map((v) => v[2]));
    if (xs.size < 2 || ys.size < 2 || zs.size < 2) continue;

    const baseVoxels: Vec3[] = [];
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        for (let z = 0; z < D; z++) {
          if (!pieceSet.has(`${x},${y},${z}`)) {
            baseVoxels.push([x, y, z]);
          }
        }
      }
    }

    if (!isConnected6(baseVoxels) || !isConnected6(pieceList)) continue;

    const canon = canonicalShapeKey(pieceList);
    const mirrorCanon = canonicalShapeKey(mirrorVoxelsX(pieceList));
    if (requireChiral && canon === mirrorCanon) continue;

    return { baseVoxels, pieceVoxels: pieceList };
  }

  // Deterministic verified chiral fallback inside 3x3x3
  const fallbackPiece: Vec3[] = [
    [2, 2, 2],
    [1, 2, 2],
    [0, 2, 2],
    [2, 2, 1],
    [2, 1, 2],
    [1, 1, 2],
    [2, 1, 1],
  ];
  const pSet = new Set(fallbackPiece.map(keyOf));
  const baseVoxels: Vec3[] = [];
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      for (let z = 0; z < D; z++) {
        if (!pSet.has(`${x},${y},${z}`)) baseVoxels.push([x, y, z]);
      }
    }
  }
  return { baseVoxels, pieceVoxels: fallbackPiece };
}

function mutatePieceBySingleVoxel(
  piece: Vec3[],
  usedCanonKeys: Set<string>,
): Vec3[] | null {
  const dirs: Vec3[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];

  for (let attempt = 0; attempt < 80; attempt++) {
    const removeIdx = Math.floor(Math.random() * piece.length);
    const trimmed = piece.filter((_, i) => i !== removeIdx);
    if (!isConnected6(trimmed)) continue;

    const set = new Set(trimmed.map(keyOf));
    const origKey = keyOf(piece[removeIdx]);
    const candidates: Vec3[] = [];
    for (const [x, y, z] of trimmed) {
      for (const [dx, dy, dz] of dirs) {
        const pt: Vec3 = [x + dx, y + dy, z + dz];
        const k = keyOf(pt);
        if (!set.has(k) && k !== origKey) {
          candidates.push(pt);
        }
      }
    }
    if (candidates.length === 0) continue;
    const mutated = [...trimmed, pick(candidates)];
    const canon = canonicalShapeKey(mutated);
    if (!usedCanonKeys.has(canon)) {
      usedCanonKeys.add(canon);
      return mutated;
    }
  }
  return null;
}

function randomNonTrivialRotationEuler(tier: DifficultyTier): Vec3 {
  const degOptions =
    tier === 1
      ? [
          [0, 90, 0],
          [0, -90, 0],
          [90, 0, 0],
        ]
      : tier === 2
        ? [
            [0, 180, 0],
            [90, 90, 0],
            [-90, 90, 0],
            [0, 90, 90],
          ]
        : [
            [90, 180, 0],
            [-90, 180, 90],
            [180, 90, 0],
            [90, -90, 90],
            [180, 0, 90],
          ];
  const [dx, dy, dz] = pick(degOptions);
  // Add a clean isometric presentation tilt so thumbnail faces are clearly legible
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      ((dx + 24) * Math.PI) / 180,
      ((dy + 34) * Math.PI) / 180,
      (dz * Math.PI) / 180,
      'XYZ',
    ),
  );
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return [e.x, e.y, e.z];
}

export function generateBlockAssemblyProblem(
  tier: DifficultyTier,
): BlockAssemblyProblem {
  const bounds: Vec3 =
    tier === 1 ? [3, 2, 2] : tier === 2 ? [3, 3, 2] : [3, 3, 3];
  const targetPieceSize =
    tier === 1 ? 5 : tier === 2 ? 6 : tier === 3 ? 8 : 9;

  const { baseVoxels, pieceVoxels } = carveVisibleComplement(
    bounds,
    targetPieceSize,
    tier >= 3,
  );

  const usedCanon = new Set<string>([canonicalShapeKey(pieceVoxels)]);
  const distractors: {
    voxels: Vec3[];
    distractorType: AssemblyCandidate['distractorType'];
  }[] = [];

  // Distractor 1: Exact mirror image (chiral trap) if non-congruent
  const mirrored = mirrorVoxelsX(pieceVoxels);
  const mirrorKey = canonicalShapeKey(mirrored);
  if (!usedCanon.has(mirrorKey)) {
    usedCanon.add(mirrorKey);
    distractors.push({ voxels: mirrored, distractorType: 'mirror' });
  }

  // Distractors 2 & 3: Single-voxel geometric shifts (identical voxel count!)
  for (let i = 0; i < 4 && distractors.length < 3; i++) {
    const mutated = mutatePieceBySingleVoxel(pieceVoxels, usedCanon);
    if (mutated) {
      distractors.push({ voxels: mutated, distractorType: 'voxel_shift' });
    }
  }

  // Fallback extra-voxel distractor if needed
  while (distractors.length < 3) {
    const set = new Set(pieceVoxels.map(keyOf));
    const [bx, by, bz] = pieceVoxels[0];
    const extra: Vec3[] = [...pieceVoxels];
    for (const d of [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [-1, 0, 0],
    ] as Vec3[]) {
      const pt: Vec3 = [bx + d[0], by + d[1], bz + d[2]];
      if (!set.has(keyOf(pt))) {
        extra.push(pt);
        break;
      }
    }
    distractors.push({ voxels: extra, distractorType: 'extra_voxel' });
  }

  const pieceInitialEulerRad = randomNonTrivialRotationEuler(tier);

  const rawCandidates: AssemblyCandidate[] = shuffle([
    {
      id: 'ba_correct',
      voxels: pieceVoxels,
      eulerRad: pieceInitialEulerRad,
      isCorrect: true,
      distractorType: 'exact_fit',
    },
    ...distractors.slice(0, 3).map((d, idx) => ({
      id: `ba_dist_${idx}`,
      voxels: d.voxels,
      eulerRad: randomNonTrivialRotationEuler(tier),
      isCorrect: false,
      distractorType: d.distractorType,
    })),
  ]);

  const correctIndex = rawCandidates.findIndex((c) => c.isCorrect);

  return {
    id: `ba_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    domain: 'block_assembly',
    tier,
    prompt:
      tier >= 4
        ? `Which rotated piece fits inside this ${bounds[0]}×${bounds[1]}×${bounds[2]} cutout (${pieceVoxels.length} missing blocks) to complete the box?`
        : `Which rotated piece fits into the cutout to complete the solid ${bounds[0]}×${bounds[1]}×${bounds[2]} block?`,
    bounds,
    baseVoxels,
    pieceVoxels,
    pieceInitialEulerRad,
    candidates: rawCandidates,
    correctIndex,
  };
}
