import {
  DifficultyTier,
  PaperFoldingCandidate,
  PaperFoldingProblem,
  PaperFoldStep,
  PaperHole,
  PaperHoleShape,
  Vec2,
} from '../../types/spatial';

const EPS = 1e-6;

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

/** Signed distance (unnormalized) of point P from directed line A -> B */
function lineSide(p: Vec2, a: Vec2, b: Vec2): number {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

/** Exact reflection of 2D point P across line A -> B */
function reflectPoint(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return [p[0], p[1]];
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq;
  const projX = a[0] + t * dx;
  const projY = a[1] + t * dy;
  return [2 * projX - p[0], 2 * projY - p[1]];
}

/** Sutherland-Hodgman clip of convex polygon against half-plane (keepSign * lineSide >= 0) */
function clipPolygonHalfPlane(
  poly: Vec2[],
  a: Vec2,
  b: Vec2,
  keepSign: 1 | -1,
): Vec2[] {
  if (poly.length < 3) return [];
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const next = poly[(i + 1) % poly.length];
    const dc = keepSign * lineSide(curr, a, b);
    const dn = keepSign * lineSide(next, a, b);
    const inC = dc >= -EPS;
    const inN = dn >= -EPS;

    if (inC && inN) {
      out.push(next);
    } else if (inC && !inN) {
      const t = dc / (dc - dn);
      out.push([curr[0] + t * (next[0] - curr[0]), curr[1] + t * (next[1] - curr[1])]);
    } else if (!inC && inN) {
      const t = dc / (dc - dn);
      out.push([curr[0] + t * (next[0] - curr[0]), curr[1] + t * (next[1] - curr[1])]);
      out.push(next);
    }
  }
  return out.length >= 3 ? out : [];
}

function polygonArea(poly: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    a += p1[0] * p2[1] - p2[0] * p1[1];
  }
  return Math.abs(a) * 0.5;
}

function pointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > p[1] !== yj > p[1] &&
      p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function dedupeHoles(holes: PaperHole[]): PaperHole[] {
  const result: PaperHole[] = [];
  for (const h of holes) {
    if (h.x < 0.03 || h.x > 0.97 || h.y < 0.03 || h.y > 0.97) continue;
    const exists = result.some(
      (r) =>
        r.shape === h.shape &&
        Math.hypot(r.x - h.x, r.y - h.y) < 0.035,
    );
    if (!exists) {
      result.push({
        x: Math.round(h.x * 1000) / 1000,
        y: Math.round(h.y * 1000) / 1000,
        shape: h.shape,
      });
    }
  }
  return result;
}

function holesSignature(holes: PaperHole[]): string {
  return [...holes]
    .map((h) => `${h.shape[0]}:${Math.round(h.x * 20)}_${Math.round(h.y * 20)}`)
    .sort()
    .join('|');
}

function holesTooClose(a: PaperHole[], b: PaperHole[]): boolean {
  if (a.length !== b.length) return false;
  if (holesSignature(a) === holesSignature(b)) return true;
  // Check greedy matching Hausdorff distance
  let maxMinDist = 0;
  for (const ha of a) {
    let best = Infinity;
    for (const hb of b) {
      if (hb.shape !== ha.shape) continue;
      best = Math.min(best, Math.hypot(ha.x - hb.x, ha.y - hb.y));
    }
    maxMinDist = Math.max(maxMinDist, best);
  }
  return maxMinDist < 0.075;
}

interface FoldDef {
  lineA: Vec2;
  lineB: Vec2;
  foldFromSide: 1 | -1;
  arrowFrom: Vec2;
  arrowTo: Vec2;
  label: string;
}

interface FoldedLayer {
  poly: Vec2[];
  /** Reflections applied to reach this layer (in chronological order with fold index) */
  reflections: { a: Vec2; b: Vec2; foldIdx: number }[];
}

interface FoldPreset {
  tier: DifficultyTier;
  folds: FoldDef[];
  /** Candidate punch positions guaranteed to lie cleanly inside final folded region */
  punchPools: Vec2[];
  multiPunch?: boolean;
}

const FOLD_PRESETS: FoldPreset[] = [
  // ================= TIER 1 (2 orthogonal folds) =================
  {
    tier: 1,
    folds: [
      {
        lineA: [0, 0.5],
        lineB: [1, 0.5],
        foldFromSide: -1, // top half (y < 0.5) folds down
        arrowFrom: [0.5, 0.22],
        arrowTo: [0.5, 0.72],
        label: 'Fold top half down',
      },
      {
        lineA: [0.5, 0],
        lineB: [0.5, 1],
        foldFromSide: 1, // left half (x < 0.5) folds right
        arrowFrom: [0.25, 0.75],
        arrowTo: [0.75, 0.75],
        label: 'Fold left half right',
      },
    ],
    punchPools: [
      [0.64, 0.64],
      [0.82, 0.64],
      [0.64, 0.84],
      [0.82, 0.82],
      [0.74, 0.62],
    ],
  },
  {
    tier: 1,
    folds: [
      {
        lineA: [0.5, 0],
        lineB: [0.5, 1],
        foldFromSide: -1, // right half folds left
        arrowFrom: [0.78, 0.5],
        arrowTo: [0.28, 0.5],
        label: 'Fold right half left',
      },
      {
        lineA: [0, 0.5],
        lineB: [1, 0.5],
        foldFromSide: 1, // bottom half folds up
        arrowFrom: [0.25, 0.78],
        arrowTo: [0.25, 0.28],
        label: 'Fold bottom half up',
      },
    ],
    punchPools: [
      [0.18, 0.2],
      [0.36, 0.18],
      [0.18, 0.36],
      [0.36, 0.36],
    ],
  },

  // ================= TIER 2 (diagonal + orthogonal folds) =================
  {
    tier: 2,
    folds: [
      {
        lineA: [0, 0],
        lineB: [1, 1],
        foldFromSide: -1, // upper-right triangle folds down-left
        arrowFrom: [0.76, 0.24],
        arrowTo: [0.3, 0.7],
        label: 'Fold diagonally down-left',
      },
      {
        lineA: [0, 1],
        lineB: [1, 0],
        foldFromSide: -1, // upper-left half of triangle folds down-right
        arrowFrom: [0.2, 0.52],
        arrowTo: [0.52, 0.84],
        label: 'Fold corner across center diagonal',
      },
    ],
    punchPools: [
      [0.5, 0.76],
      [0.36, 0.84],
      [0.66, 0.84],
      [0.5, 0.86],
    ],
  },
  {
    tier: 2,
    folds: [
      {
        lineA: [0, 0.5],
        lineB: [1, 0.5],
        foldFromSide: -1, // top folds down
        arrowFrom: [0.5, 0.2],
        arrowTo: [0.5, 0.72],
        label: 'Fold top half down',
      },
      {
        lineA: [0.5, 0],
        lineB: [0.5, 1],
        foldFromSide: 1, // left folds right
        arrowFrom: [0.25, 0.75],
        arrowTo: [0.75, 0.75],
        label: 'Fold left half right',
      },
      {
        lineA: [0.5, 0.5],
        lineB: [1, 1],
        foldFromSide: -1, // upper-right triangle of quadrant folds down-left
        arrowFrom: [0.86, 0.62],
        arrowTo: [0.64, 0.84],
        label: 'Fold quadrant diagonally',
      },
    ],
    punchPools: [
      [0.64, 0.86],
      [0.74, 0.9],
      [0.6, 0.74],
    ],
  },

  // ================= TIER 3 (3 folds, asymmetric corner tucks & double punch) =================
  {
    tier: 3,
    folds: [
      {
        lineA: [0, 0.5],
        lineB: [1, 0.5],
        foldFromSide: -1,
        arrowFrom: [0.5, 0.2],
        arrowTo: [0.5, 0.72],
        label: 'Fold top half down',
      },
      {
        lineA: [0.5, 0.5],
        lineB: [1, 1],
        foldFromSide: -1, // right corner folds diagonally down-left onto bottom-center
        arrowFrom: [0.88, 0.62],
        arrowTo: [0.64, 0.86],
        label: 'Tuck upper-right corner diagonally',
      },
      {
        lineA: [0.5, 0],
        lineB: [0.5, 1],
        foldFromSide: 1, // left half folds right over the tucked flap
        arrowFrom: [0.24, 0.75],
        arrowTo: [0.74, 0.75],
        label: 'Fold left half right',
      },
    ],
    punchPools: [
      [0.64, 0.84],
      [0.84, 0.66],
      [0.62, 0.64],
      [0.76, 0.86],
    ],
    multiPunch: true,
  },
  {
    tier: 3,
    folds: [
      {
        lineA: [0.5, 0],
        lineB: [0.5, 1],
        foldFromSide: -1, // right folds left
        arrowFrom: [0.78, 0.5],
        arrowTo: [0.26, 0.5],
        label: 'Fold right half left',
      },
      {
        lineA: [0, 0.5],
        lineB: [0.5, 0],
        foldFromSide: -1, // top-left corner folds diagonally down-right
        arrowFrom: [0.14, 0.14],
        arrowTo: [0.36, 0.36],
        label: 'Fold top-left corner inward',
      },
      {
        lineA: [0, 0.5],
        lineB: [1, 0.5],
        foldFromSide: 1, // bottom folds up over top
        arrowFrom: [0.25, 0.78],
        arrowTo: [0.25, 0.28],
        label: 'Fold bottom half up',
      },
    ],
    punchPools: [
      [0.34, 0.34],
      [0.16, 0.18],
      [0.4, 0.16],
      [0.18, 0.38],
    ],
    multiPunch: true,
  },

  // ================= TIER 4 MASTER (4 compound folds + 2 distinct punch shapes) =================
  {
    tier: 4,
    folds: [
      {
        lineA: [0, 0],
        lineB: [1, 1],
        foldFromSide: -1,
        arrowFrom: [0.75, 0.25],
        arrowTo: [0.28, 0.72],
        label: 'Fold main diagonal down-left',
      },
      {
        lineA: [0, 1],
        lineB: [1, 0],
        foldFromSide: -1,
        arrowFrom: [0.2, 0.52],
        arrowTo: [0.5, 0.82],
        label: 'Fold cross-diagonal down-right',
      },
      {
        lineA: [0.5, 0],
        lineB: [0.5, 1],
        foldFromSide: 1, // left triangle half folds right
        arrowFrom: [0.32, 0.85],
        arrowTo: [0.68, 0.85],
        label: 'Fold left triangle right',
      },
      {
        lineA: [0.5, 0.75],
        lineB: [1, 0.75],
        foldFromSide: 1, // bottom strip folds up
        arrowFrom: [0.68, 0.92],
        arrowTo: [0.68, 0.62],
        label: 'Fold bottom strip upward',
      },
    ],
    punchPools: [
      [0.64, 0.66],
      [0.58, 0.58],
      [0.72, 0.68],
      [0.62, 0.7],
    ],
    multiPunch: true,
  },
  {
    tier: 4,
    folds: [
      {
        lineA: [0, 0.5],
        lineB: [1, 0.5],
        foldFromSide: -1,
        arrowFrom: [0.5, 0.22],
        arrowTo: [0.5, 0.72],
        label: 'Fold top half down',
      },
      {
        lineA: [0.5, 0],
        lineB: [0.5, 1],
        foldFromSide: 1,
        arrowFrom: [0.24, 0.75],
        arrowTo: [0.74, 0.75],
        label: 'Fold left half right',
      },
      {
        lineA: [0.5, 1],
        lineB: [1, 0.5],
        foldFromSide: 1, // bottom-right corner folds up-left
        arrowFrom: [0.88, 0.88],
        arrowTo: [0.64, 0.64],
        label: 'Fold bottom-right corner diagonally',
      },
      {
        lineA: [0.5, 0.5],
        lineB: [1, 1],
        foldFromSide: -1, // upper-right folds down-left
        arrowFrom: [0.8, 0.6],
        arrowTo: [0.62, 0.78],
        label: 'Fold diagonal crease down-left',
      },
    ],
    punchPools: [
      [0.58, 0.72],
      [0.62, 0.84],
      [0.68, 0.74],
      [0.56, 0.62],
    ],
    multiPunch: true,
  },
];

function simulateFolds(folds: FoldDef[]): {
  steps: PaperFoldStep[];
  finalLayers: FoldedLayer[];
} {
  let layers: FoldedLayer[] = [
    {
      poly: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      reflections: [],
    },
  ];
  const steps: PaperFoldStep[] = [];

  for (let foldIdx = 0; foldIdx < folds.length; foldIdx++) {
    const f = folds[foldIdx];
    const nextLayers: FoldedLayer[] = [];
    const movingPolys: Vec2[][] = [];
    const stationaryPolys: Vec2[][] = [];

    for (const layer of layers) {
      const stayed = clipPolygonHalfPlane(
        layer.poly,
        f.lineA,
        f.lineB,
        (f.foldFromSide * -1) as 1 | -1,
      );
      if (stayed.length >= 3 && polygonArea(stayed) > 1e-4) {
        nextLayers.push({
          poly: stayed,
          reflections: layer.reflections,
        });
        stationaryPolys.push(stayed);
      }

      const moved = clipPolygonHalfPlane(
        layer.poly,
        f.lineA,
        f.lineB,
        f.foldFromSide,
      );
      if (moved.length >= 3 && polygonArea(moved) > 1e-4) {
        movingPolys.push(moved);
        const reflectedPoly = moved.map((pt) =>
          reflectPoint(pt, f.lineA, f.lineB),
        );
        nextLayers.push({
          poly: reflectedPoly,
          reflections: [
            ...layer.reflections,
            { a: f.lineA, b: f.lineB, foldIdx },
          ],
        });
      }
    }

    // Representative outer silhouette of moving flap and resulting folded region
    const largestMoving =
      movingPolys.sort((a, b) => polygonArea(b) - polygonArea(a))[0] ?? [];
    const largestResult =
      nextLayers
        .map((l) => l.poly)
        .sort((a, b) => polygonArea(b) - polygonArea(a))[0] ?? [];

    steps.push({
      lineA: f.lineA,
      lineB: f.lineB,
      foldFromSide: f.foldFromSide,
      movingFlap: largestMoving,
      foldedRegion: largestResult,
      arrowFrom: f.arrowFrom,
      arrowTo: f.arrowTo,
      label: f.label,
    });

    layers = nextLayers;
  }

  return { steps, finalLayers: layers };
}

/**
 * Computes exact unfolded holes at every stage of unfolding (0 = folded packet, folds.length = completely unfolded)
 */
function computeUnfoldStages(
  finalLayers: FoldedLayer[],
  punches: PaperHole[],
  totalFolds: number,
): PaperHole[][] {
  const stages: PaperHole[][] = [];
  for (let u = 0; u <= totalFolds; u++) {
    const minFoldIdxToUndo = totalFolds - u;
    const stageHoles: PaperHole[] = [];
    for (const punch of punches) {
      const p: Vec2 = [punch.x, punch.y];
      for (const layer of finalLayers) {
        if (!pointInPolygon(p, layer.poly)) continue;
        let cur: Vec2 = [p[0], p[1]];
        for (let r = layer.reflections.length - 1; r >= 0; r--) {
          if (layer.reflections[r].foldIdx >= minFoldIdxToUndo) {
            cur = reflectPoint(
              cur,
              layer.reflections[r].a,
              layer.reflections[r].b,
            );
          }
        }
        stageHoles.push({ x: cur[0], y: cur[1], shape: punch.shape });
      }
    }
    stages.push(dedupeHoles(stageHoles));
  }
  return stages;
}

function unfoldFromPunches(
  finalLayers: FoldedLayer[],
  punches: PaperHole[],
): PaperHole[] {
  const holes: PaperHole[] = [];
  for (const punch of punches) {
    const p: Vec2 = [punch.x, punch.y];
    for (const layer of finalLayers) {
      if (!pointInPolygon(p, layer.poly)) continue;
      let cur: Vec2 = [p[0], p[1]];
      for (let r = layer.reflections.length - 1; r >= 0; r--) {
        cur = reflectPoint(cur, layer.reflections[r].a, layer.reflections[r].b);
      }
      holes.push({ x: cur[0], y: cur[1], shape: punch.shape });
    }
  }
  return dedupeHoles(holes);
}

export function generatePaperFoldingProblem(
  tier: DifficultyTier,
): PaperFoldingProblem {
  const matchingPresets = FOLD_PRESETS.filter((p) => p.tier === tier);
  const preset = pick(matchingPresets);

  // Randomly rotate or flip the entire fold preset by 90°/180°/270° for huge puzzle variety!
  const rot90 = Math.floor(Math.random() * 4);
  const rotPt = ([x, y]: Vec2): Vec2 => {
    let rx = x;
    let ry = y;
    for (let k = 0; k < rot90; k++) {
      const nx = 1 - ry;
      const ny = rx;
      rx = nx;
      ry = ny;
    }
    return [rx, ry];
  };

  const transformedFolds: FoldDef[] = preset.folds.map((f) => ({
    ...f,
    lineA: rotPt(f.lineA),
    lineB: rotPt(f.lineB),
    arrowFrom: rotPt(f.arrowFrom),
    arrowTo: rotPt(f.arrowTo),
  }));

  const { steps, finalLayers } = simulateFolds(transformedFolds);

  const pool = shuffle(preset.punchPools.map(rotPt));
  const shapes: PaperHoleShape[] =
    tier >= 4 ? ['circle', 'diamond'] : tier === 3 ? ['circle', 'square'] : ['circle'];

  const punchCount = preset.multiPunch ? 2 : 1;
  const punches: PaperHole[] = [];
  for (let i = 0; i < pool.length && punches.length < punchCount; i++) {
    const pt = pool[i];
    const hitCount = finalLayers.filter((l) => pointInPolygon(pt, l.poly)).length;
    if (hitCount >= 2) {
      punches.push({
        x: pt[0],
        y: pt[1],
        shape: shapes[punches.length % shapes.length],
      });
    }
  }
  if (punches.length === 0) {
    punches.push({ x: pool[0][0], y: pool[0][1], shape: 'circle' });
  }

  const unfoldStages = computeUnfoldStages(
    finalLayers,
    punches,
    transformedFolds.length,
  );
  const correctHoles = unfoldStages[unfoldStages.length - 1];

  // Build 3 high-rigor geometric distractors
  const distractors: { holes: PaperHole[]; reason: string }[] = [];
  const tryAdd = (holes: PaperHole[], reason: string) => {
    const clean = dedupeHoles(holes);
    if (clean.length === 0) return;
    if (holesTooClose(clean, correctHoles)) return;
    if (distractors.some((d) => holesTooClose(d.holes, clean))) return;
    distractors.push({ holes: clean, reason });
  };

  // Distractor 1: Rotate correct pattern 90° (classic symmetry orientation trap)
  tryAdd(
    correctHoles.map((h) => ({ x: 1 - h.y, y: h.x, shape: h.shape })),
    'Rotated 90° relative to actual fold axes',
  );

  // Distractor 2: Mirror across wrong diagonal or midline
  tryAdd(
    correctHoles.map((h) => ({ x: h.y, y: h.x, shape: h.shape })),
    'Reflected across wrong diagonal crease',
  );

  // Distractor 3: Unfold with shifted punch location (right symmetry count, wrong offset)
  const altPunchPool = pool.filter(
    (pt) => !punches.some((p) => Math.hypot(p.x - pt[0], p.y - pt[1]) < 0.08),
  );
  if (altPunchPool.length > 0) {
    const shiftedPunches = punches.map((p, idx) =>
      idx === 0
        ? { x: altPunchPool[0][0], y: altPunchPool[0][1], shape: p.shape }
        : p,
    );
    tryAdd(
      unfoldFromPunches(finalLayers, shiftedPunches),
      'Punch offset misjudged relative to fold edge',
    );
  }

  // Distractor 4: Missing half of reflections (forgot one fold step)
  if (unfoldStages.length >= 2) {
    const partial = unfoldStages[unfoldStages.length - 2];
    if (partial.length > 0 && partial.length < correctHoles.length) {
      tryAdd(partial, 'Missed one unfolding reflection step');
    }
  }

  // Distractor 5: Horizontal or vertical mirror of correct pattern
  tryAdd(
    correctHoles.map((h) => ({ x: 1 - h.x, y: h.y, shape: h.shape })),
    'Horizontally mirrored across center axis',
  );
  tryAdd(
    correctHoles.map((h) => ({ x: h.x, y: 1 - h.y, shape: h.shape })),
    'Vertically mirrored across center axis',
  );

  // Distractor 6: Perturb radial distance toward/away from center (0.5, 0.5)
  tryAdd(
    correctHoles.map((h) => ({
      x: Math.max(0.08, Math.min(0.92, 0.5 + (h.x - 0.5) * 0.62)),
      y: Math.max(0.08, Math.min(0.92, 0.5 + (h.y - 0.5) * 0.62)),
      shape: h.shape,
    })),
    'Incorrect punch spacing from sheet center',
  );
  tryAdd(
    correctHoles.map((h) => ({
      x: Math.max(0.08, Math.min(0.92, 0.5 + (h.x - 0.5) * 1.28)),
      y: Math.max(0.08, Math.min(0.92, 0.5 + (h.y - 0.5) * 1.28)),
      shape: h.shape,
    })),
    'Punches placed too close to outer sheet border',
  );

  const selectedDistractors = distractors.slice(0, 3);
  while (selectedDistractors.length < 3) {
    const extra = correctHoles.map((h, i) => ({
      x: Math.max(0.1, Math.min(0.9, h.x + (i % 2 === 0 ? 0.14 : -0.14))),
      y: h.y,
      shape: h.shape,
    }));
    selectedDistractors.push({
      holes: dedupeHoles(extra),
      reason: 'Asymmetric displacement error',
    });
  }

  const rawCandidates: PaperFoldingCandidate[] = shuffle([
    {
      id: 'pf_correct',
      holes: correctHoles,
      isCorrect: true,
      reason: `Exact unfolded pattern (${correctHoles.length} punched holes)`,
    },
    ...selectedDistractors.map((d, idx) => ({
      id: `pf_dist_${idx}`,
      holes: d.holes,
      isCorrect: false,
      reason: d.reason,
    })),
  ]);

  const correctIndex = rawCandidates.findIndex((c) => c.isCorrect);

  return {
    id: `pf_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    domain: 'paper_folding',
    tier,
    prompt:
      tier >= 4
        ? `The square sheet is folded ${steps.length} times and punched in ${punches.length} places. Pick the unfolded sheet that matches.`
        : `The square sheet is folded ${steps.length} times as shown, then punched through all layers. Pick the unfolded sheet that matches.`,
    folds: steps,
    punches,
    unfoldStages,
    candidates: rawCandidates,
    correctIndex,
  };
}
