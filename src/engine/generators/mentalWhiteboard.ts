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
    case 'mirror_v':
      return [size - 1 - row, col];
    case 'rot90_then_mirror_h': {
      const [r1, c1] = [col, size - 1 - row];
      return [r1, size - 1 - c1];
    }
    case 'mirror_h_then_rot90': {
      const [r1, c1] = [row, size - 1 - col];
      return [c1, size - 1 - r1];
    }
  }
}

const TRANSFORM_LABELS: Record<WhiteboardTransform, string> = {
  identity: 'Hold exact orientation (no transformation)',
  rotate_90_cw: 'Rotate 90° clockwise in your mind',
  rotate_90_ccw: 'Rotate 90° counter-clockwise in your mind',
  mirror_h: 'Mirror horizontally (flip left ↔ right)',
  mirror_v: 'Mirror vertically (flip top ↔ bottom)',
  rotate_180: 'Rotate 180° upside-down in your mind',
  rot90_then_mirror_h: 'Compound: Rotate 90° CW, then mirror left ↔ right',
  mirror_h_then_rot90: 'Compound: Mirror left ↔ right, then rotate 90° CW',
};

function generateStructuredPattern(
  gridSize: number,
  cellCount: number,
): [number, number][] {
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

  addCell(
    Math.floor(Math.random() * gridSize),
    Math.floor(Math.random() * gridSize),
  );

  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let guard = 0;
  while (list.length < cellCount && guard < 240) {
    guard++;
    if (Math.random() < 0.72) {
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
  const gridSize = tier === 1 ? 4 : tier === 2 ? 5 : 6;
  const cellCount = tier === 1 ? 5 : tier === 2 ? 7 : tier === 3 ? 9 : 11;
  const inspectDurationMs =
    tier === 1 ? 4000 : tier === 2 ? 4500 : tier === 3 ? 5000 : 5200;
  const holdDurationMs =
    tier === 1 ? 3000 : tier === 2 ? 3500 : tier === 3 ? 4200 : 5000;

  const transformPool: WhiteboardTransform[] =
    tier === 1
      ? ['identity']
      : tier === 2
        ? ['rotate_90_cw', 'mirror_h', 'rotate_90_ccw']
        : tier === 3
          ? ['rotate_90_cw', 'rotate_90_ccw', 'rotate_180', 'mirror_v']
          : ['rot90_then_mirror_h', 'mirror_h_then_rot90'];
  const transform =
    transformPool[Math.floor(Math.random() * transformPool.length)];

  let sourceCells = generateStructuredPattern(gridSize, cellCount);
  let targetCells = sourceCells.map(([r, c]) =>
    transformCell(r, c, gridSize, transform),
  );

  if (transform !== 'identity') {
    for (let attempt = 0; attempt < 20; attempt++) {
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
    tier === 4
      ? `Remember the ${cellCount}-square pattern on the ${gridSize}×${gridSize} grid, apply both steps in order while the grid is hidden, then draw the result.`
      : transform === 'identity'
        ? `Remember the ${cellCount}-square pattern while the grid is hidden, then click the matching squares.`
        : `Remember the ${cellCount}-square pattern, apply the change while the grid is hidden, then click the resulting squares.`;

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
