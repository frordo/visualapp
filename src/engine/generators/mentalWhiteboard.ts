import {
  DifficultyTier,
  MentalWhiteboardProblem,
  WhiteboardTransform,
} from '../../types/spatial';

function transformCell(
  row: number,
  col: number,
  size: number,
  transform: WhiteboardTransform,
): [number, number] {
  switch (transform) {
    case 'identity':
      return [row, col];
    case 'rotate_90_cw':
      return [col, size - 1 - row];
    case 'rotate_90_ccw':
      return [size - 1 - col, row];
    case 'rotate_180':
      return [size - 1 - row, size - 1 - col];
    case 'mirror_h':
      return [row, size - 1 - col];
  }
}

const TRANSFORM_LABELS: Record<WhiteboardTransform, string> = {
  identity: 'Hold exact orientation (no transformation)',
  rotate_90_cw: 'Rotate 90° clockwise in your mind',
  rotate_90_ccw: 'Rotate 90° counter-clockwise in your mind',
  mirror_h: 'Mirror horizontally (flip left ↔ right)',
  rotate_180: 'Rotate 180° upside-down in your mind',
};

function generateStructuredPattern(
  gridSize: number,
  cellCount: number,
): [number, number][] {
  // Generate 1-2 cohesive architectural clusters (resembling floorplan/glyph shapes)
  // rather than pure uniform random noise, enabling real gestalt mental visualization.
  const selected = new Set<string>();
  const list: [number, number][] = [];

  const addCell = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (!selected.has(key) && r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
      selected.add(key);
      list.push([r, c]);
      return true;
    }
    return false;
  };

  // Seed 1
  const r0 = Math.floor(Math.random() * gridSize);
  const c0 = Math.floor(Math.random() * gridSize);
  addCell(r0, c0);

  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let guard = 0;
  while (list.length < cellCount && guard < 200) {
    guard++;
    // 78% grow organically from existing motif, 22% place a satellite anchor
    if (Math.random() < 0.78) {
      const [br, bc] = list[Math.floor(Math.random() * list.length)];
      const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)];
      addCell(br + dr, bc + dc);
    } else {
      addCell(
        Math.floor(Math.random() * gridSize),
        Math.floor(Math.random() * gridSize),
      );
    }
  }

  return list;
}

export function generateMentalWhiteboardProblem(
  tier: DifficultyTier,
): MentalWhiteboardProblem {
  const gridSize = tier === 1 ? 4 : tier === 2 ? 5 : 5;
  const cellCount = tier === 1 ? 5 : tier === 2 ? 6 : 8;
  const inspectDurationMs = tier === 1 ? 4000 : tier === 2 ? 4500 : 5000;
  const holdDurationMs = tier === 1 ? 3000 : tier === 2 ? 3500 : 4000;

  const transformPool: WhiteboardTransform[] =
    tier === 1
      ? ['identity']
      : tier === 2
        ? ['rotate_90_cw', 'mirror_h', 'rotate_90_ccw']
        : ['rotate_90_cw', 'rotate_90_ccw', 'rotate_180', 'mirror_h'];
  const transform =
    transformPool[Math.floor(Math.random() * transformPool.length)];

  // Ensure transformed pattern isn't accidentally identical to source when transform != identity
  let sourceCells = generateStructuredPattern(gridSize, cellCount);
  let targetCells = sourceCells.map(([r, c]) =>
    transformCell(r, c, gridSize, transform),
  );

  if (transform !== 'identity') {
    for (let attempt = 0; attempt < 15; attempt++) {
      const srcSig = sourceCells.map(([r, c]) => `${r},${c}`).sort().join('|');
      const dstSig = targetCells.map(([r, c]) => `${r},${c}`).sort().join('|');
      if (srcSig !== dstSig) break;
      sourceCells = generateStructuredPattern(gridSize, cellCount);
      targetCells = sourceCells.map(([r, c]) =>
        transformCell(r, c, gridSize, transform),
      );
    }
  }

  const prompt =
    transform === 'identity'
      ? `Inspect the ${cellCount}-cell architectural pattern, hold the stabilized afterimage across the blank delay, then reconstruct it accurately.`
      : `Inspect the ${cellCount}-cell pattern, hold it on your mental whiteboard while applying the transformation, then plot the transformed result.`;

  return {
    id: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    domain: 'mental_whiteboard',
    tier,
    prompt,
    gridSize,
    inspectDurationMs,
    holdDurationMs,
    transform,
    transformLabel: TRANSFORM_LABELS[transform],
    sourceCells,
    targetCells,
  };
}
