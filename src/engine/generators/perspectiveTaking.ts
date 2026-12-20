import {
  DifficultyTier,
  LandmarkKind,
  PerspectiveLandmark,
  PerspectiveTakingProblem,
  PerspectiveViewCandidate,
  ProjectedLandmark2D,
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

const LANDMARK_CATALOG: {
  kind: LandmarkKind;
  label: string;
  colorHex: string;
  height: number;
  radius: number;
}[] = [
  {
    kind: 'cylinder',
    label: 'Cobalt Cylinder',
    colorHex: '#1D4ED8',
    height: 1.55,
    radius: 0.34,
  },
  {
    kind: 'pyramid',
    label: 'Terracotta Pyramid',
    colorHex: '#C2410C',
    height: 1.38,
    radius: 0.42,
  },
  {
    kind: 'cube_arch',
    label: 'Charcoal Block',
    colorHex: '#272C33',
    height: 0.96,
    radius: 0.38,
  },
  {
    kind: 'hex_prism',
    label: 'Emerald Hex-Tower',
    colorHex: '#047857',
    height: 1.24,
    radius: 0.35,
  },
  {
    kind: 'sphere_pedestal',
    label: 'Ochre Orb-Pillar',
    colorHex: '#B45309',
    height: 1.12,
    radius: 0.33,
  },
];

/**
 * Exact right-handed 3D pinhole projection matching Three.js PerspectiveCamera
 * looking from (R*sin(az)*cos(el), R*sin(el)+0.4, R*cos(az)*cos(el)) toward (0, 0.55, 0).
 */
export function projectLandmarksForObserver(
  landmarks: PerspectiveLandmark[],
  azimuthDeg: number,
  elevationDeg: number,
): ProjectedLandmark2D[] {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const R = 5.4;
  const targetY = 0.55;

  const camX = R * Math.cos(el) * Math.sin(az);
  const camY = R * Math.sin(el) + 0.42;
  const camZ = R * Math.cos(el) * Math.cos(az);

  // forward = normalize(target - cam)
  const fx = -camX;
  const fy = targetY - camY;
  const fz = -camZ;
  const fLen = Math.hypot(fx, fy, fz);
  const f = [fx / fLen, fy / fLen, fz / fLen];

  // right = normalize(cross(forward, worldUp(0,1,0))) = normalize([-fz, 0, fx])
  const rxRaw = -f[2];
  const rzRaw = f[0];
  const rLen = Math.hypot(rxRaw, rzRaw) || 1;
  const r = [rxRaw / rLen, 0, rzRaw / rLen];

  // camUp = cross(right, forward)
  const uVec = [
    r[1] * f[2] - r[2] * f[1],
    r[2] * f[0] - r[0] * f[2],
    r[0] * f[1] - r[1] * f[0],
  ];

  const tanHalfFov = Math.tan(((36 * Math.PI) / 180) * 0.5);
  const aspect = 1.48;

  const projected: ProjectedLandmark2D[] = landmarks.map((lm) => {
    const dx = lm.x - camX;
    const dyBase = 0 - camY;
    const dyTop = lm.height - camY;
    const dz = lm.z - camZ;

    const depth = Math.max(0.8, dx * f[0] + dyBase * f[1] + dz * f[2]);
    const xCam = dx * r[0] + dz * r[2];
    const yBaseCam = dx * uVec[0] + dyBase * uVec[1] + dz * uVec[2];
    const yTopCam = dx * uVec[0] + dyTop * uVec[1] + dz * uVec[2];

    const u = xCam / (depth * tanHalfFov * aspect);
    const vBase = yBaseCam / (depth * tanHalfFov);
    const vTop = yTopCam / (depth * tanHalfFov);
    const halfWidth = lm.radius / (depth * tanHalfFov * aspect);

    // Map NDC v in [-1, 1] -> normalized SVG y in [0, 1] (top=0, bottom=1)
    const baseY = 0.5 - vBase * 0.5;
    const topY = 0.5 - vTop * 0.5;

    return {
      id: lm.id,
      kind: lm.kind,
      colorHex: lm.colorHex,
      u,
      baseY,
      topY,
      halfWidth,
      depth,
    };
  });

  // Sort farthest-to-nearest for exact painter's occlusion
  projected.sort((a, b) => b.depth - a.depth);
  return projected;
}

function viewOrderSignature(items: ProjectedLandmark2D[]): string {
  const lr = [...items]
    .sort((a, b) => a.u - b.u)
    .map((i) => i.id)
    .join(',');
  // Also encode pairwise overlap occlusion (who is in front when overlapping)
  const overlaps: string[] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]; // farther
      const b = items[j]; // nearer
      if (Math.abs(a.u - b.u) < (a.halfWidth + b.halfWidth) * 0.9) {
        overlaps.push(`${b.id}>${a.id}`);
      }
    }
  }
  return `${lr}|${overlaps.sort().join(';')}`;
}

function isCleanProjection(
  items: ProjectedLandmark2D[],
  requireOverlap: boolean,
): boolean {
  // Keep every landmark well inside horizontal frame
  if (items.some((i) => Math.abs(i.u) > 0.78)) return false;

  const byU = [...items].sort((a, b) => a.u - b.u);
  let hasPartialOverlap = false;
  for (let i = 0; i < byU.length - 1; i++) {
    const gap = byU[i + 1].u - byU[i].u;
    // Prevent complete total hiding where user can't even see a landmark
    if (gap < 0.12) return false;
    if (gap < (byU[i].halfWidth + byU[i + 1].halfWidth) * 0.88) {
      hasPartialOverlap = true;
    }
  }
  if (requireOverlap && !hasPartialOverlap) return false;
  return true;
}

export function generatePerspectiveTakingProblem(
  tier: DifficultyTier,
): PerspectiveTakingProblem {
  const landmarkCount = tier === 1 ? 3 : tier <= 3 ? 4 : 5;
  const overviewAzimuthDeg = 28;
  const observerElevationDeg = tier === 4 ? 16 : 9;

  // Pick observer azimuth away from overview so the user genuinely has to shift perspective!
  const azimuthChoices =
    tier === 1
      ? [90, 180, 270]
      : tier === 2
        ? [110, 150, 210, 250]
        : [120, 145, 180, 215, 240, 285];

  let landmarks: PerspectiveLandmark[] = [];
  let observerAzimuthDeg = 180;
  let correctItems: ProjectedLandmark2D[] = [];

  for (let attempt = 0; attempt < 90; attempt++) {
    observerAzimuthDeg = pick(azimuthChoices);
    const chosen = shuffle(LANDMARK_CATALOG).slice(0, landmarkCount);

    // Place landmarks on asymmetric well-spaced tabletop coordinates (radius 0.35..1.55)
    const candidateLandmarks: PerspectiveLandmark[] = [];
    let placementOk = true;
    for (let i = 0; i < chosen.length; i++) {
      let placed = false;
      for (let t = 0; t < 30; t++) {
        const angle = (i / chosen.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.95;
        const rad = 0.45 + Math.random() * 1.1;
        const x = Number((Math.cos(angle) * rad).toFixed(2));
        const z = Number((Math.sin(angle) * rad).toFixed(2));
        const tooClose = candidateLandmarks.some(
          (o) => Math.hypot(o.x - x, o.z - z) < 0.92,
        );
        if (!tooClose) {
          candidateLandmarks.push({
            id: chosen[i].kind,
            kind: chosen[i].kind,
            label: chosen[i].label,
            colorHex: chosen[i].colorHex,
            x,
            z,
            height: chosen[i].height,
            radius: chosen[i].radius,
          });
          placed = true;
          break;
        }
      }
      if (!placed) {
        placementOk = false;
        break;
      }
    }

    if (!placementOk) continue;

    const proj = projectLandmarksForObserver(
      candidateLandmarks,
      observerAzimuthDeg,
      observerElevationDeg,
    );
    if (isCleanProjection(proj, tier >= 3 && attempt < 55)) {
      landmarks = candidateLandmarks;
      correctItems = proj;
      break;
    }
  }

  // Fallback guaranteed layout if tight overlap filter didn't hit
  if (landmarks.length === 0) {
    const chosen = LANDMARK_CATALOG.slice(0, landmarkCount);
    const fallbackCoords: [number, number][] = [
      [-1.1, -0.5],
      [1.0, -0.7],
      [0.2, 1.05],
      [-0.85, 0.85],
      [1.15, 0.55],
    ];
    landmarks = chosen.map((c, i) => ({
      id: c.kind,
      kind: c.kind,
      label: c.label,
      colorHex: c.colorHex,
      x: fallbackCoords[i][0],
      z: fallbackCoords[i][1],
      height: c.height,
      radius: c.radius,
    }));
    observerAzimuthDeg = 180;
    correctItems = projectLandmarksForObserver(
      landmarks,
      observerAzimuthDeg,
      observerElevationDeg,
    );
  }

  const correctSig = viewOrderSignature(correctItems);
  const usedSigs = new Set<string>([correctSig]);
  const distractors: { items: ProjectedLandmark2D[]; reason: string }[] = [];

  const tryAddAngle = (azDeg: number, reason: string) => {
    const proj = projectLandmarksForObserver(
      landmarks,
      ((azDeg % 360) + 360) % 360,
      observerElevationDeg,
    );
    const sig = viewOrderSignature(proj);
    if (usedSigs.has(sig)) return;
    if (proj.some((p) => Math.abs(p.u) > 0.88)) return;
    usedSigs.add(sig);
    distractors.push({ items: proj, reason });
  };

  // Distractor 1: 180° opposite side (classic left-right reversal + inverted depth)
  tryAddAngle(
    observerAzimuthDeg + 180,
    'Opposite 180° station (left–right and depth reversed)',
  );

  // Distractor 2: Egocentric overview trap (what YOU see instead of what the observer sees)
  tryAddAngle(
    overviewAzimuthDeg,
    'Egocentric trap (your overview angle instead of observer station)',
  );

  // Distractor 3 (Tier 3–4 Master trap): Exact mirror horizontal positions OR swapped pair
  if (tier >= 3 && distractors.length < 3) {
    // Mirror u horizontally while keeping same depths (pure left-right handedness trap)
    const mirrored = correctItems.map((it) => ({
      ...it,
      u: -it.u,
    }));
    const sig = viewOrderSignature(mirrored);
    if (!usedSigs.has(sig)) {
      usedSigs.add(sig);
      distractors.push({
        items: mirrored,
        reason: 'Left–right mirror inversion of observer horizon',
      });
    }
  }

  // Fill remaining distractors from adjacent stations (+90°, -90°, +135°, -135°)
  for (const offset of [90, -90, 135, -135, 60, -60]) {
    if (distractors.length >= 3) break;
    tryAddAngle(
      observerAzimuthDeg + offset,
      `${offset > 0 ? '+' : ''}${offset}° offset station around the plinth`,
    );
  }

  // Last resort: swap horizontal coordinates of two adjacent landmarks
  while (distractors.length < 3) {
    const byU = [...correctItems].sort((a, b) => a.u - b.u);
    const idx = distractors.length % Math.max(1, byU.length - 1);
    const swapped = correctItems.map((item) => {
      if (item.id === byU[idx].id) return { ...item, u: byU[idx + 1].u };
      if (item.id === byU[idx + 1].id) return { ...item, u: byU[idx].u };
      return item;
    });
    distractors.push({
      items: swapped,
      reason: 'Adjacent landmarks transposed horizontally',
    });
  }

  const rawCandidates: PerspectiveViewCandidate[] = shuffle([
    {
      id: 'pt_correct',
      items: correctItems,
      isCorrect: true,
      reason: 'Exact horizon order and occlusion from Station A',
    },
    ...distractors.slice(0, 3).map((d, idx) => ({
      id: `pt_dist_${idx}`,
      items: d.items,
      isCorrect: false,
      reason: d.reason,
    })),
  ]);

  const correctIndex = rawCandidates.findIndex((c) => c.isCorrect);

  return {
    id: `pt_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    domain: 'perspective_taking',
    tier,
    prompt:
      tier >= 4
        ? `Imagine standing at the blue marker (Station A) looking across the ${landmarkCount} shapes. Pick the matching left-to-right view.`
        : `Imagine standing at the blue marker (Station A) looking straight across the board. Which view matches what you would see?`,
    landmarks,
    observerAzimuthDeg,
    observerElevationDeg,
    overviewAzimuthDeg,
    candidates: rawCandidates,
    correctIndex,
  };
}
