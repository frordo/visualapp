import {
  DifficultyTier,
  OrthographicProblem,
  OrthoProjectionGrid,
  OrthoViewAxis,
  Vec3,
} from '../../types/spatial';

function generateSteppedVoxelSolid(gridSize: number, tier: DifficultyTier): Vec3[] {
  // Build heightmap h[x][z] in 0..gridSize so every column is solidly grounded (zero floating blocks)
  const heights: number[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => 0),
  );

  // Create asymmetric stepped architectural blocks
  const activeCols =
    tier === 1
      ? Math.max(4, Math.floor(gridSize * gridSize * 0.58))
      : tier === 2
        ? Math.max(6, Math.floor(gridSize * gridSize * 0.65))
        : Math.max(8, Math.floor(gridSize * gridSize * 0.68));

  // Connected growth on (x, z) footprint
  const startX = Math.floor(Math.random() * gridSize);
  const startZ = Math.floor(Math.random() * gridSize);
  const visited = new Set<string>([`${startX},${startZ}`]);
  const cells: [number, number][] = [[startX, startZ]];

  while (cells.length < activeCols) {
    const [bx, bz] = cells[Math.floor(Math.random() * cells.length)];
    const dirs: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const [dx, dz] = dirs[Math.floor(Math.random() * dirs.length)];
    const nx = bx + dx;
    const nz = bz + dz;
    if (nx < 0 || nx >= gridSize || nz < 0 || nz >= gridSize) continue;
    const key = `${nx},${nz}`;
    if (!visited.has(key)) {
      visited.add(key);
      cells.push([nx, nz]);
    }
  }

  for (const [x, z] of cells) {
    heights[x][z] = 1 + Math.floor(Math.random() * gridSize);
  }

  // Ensure at least one full-height tower and asymmetric distribution
  const [hx, hz] = cells[0];
  heights[hx][hz] = gridSize;
  if (cells.length > 2) {
    const [lx, lz] = cells[cells.length - 1];
    heights[lx][lz] = 1;
  }

  const voxels: Vec3[] = [];
  for (let x = 0; x < gridSize; x++) {
    for (let z = 0; z < gridSize; z++) {
      for (let y = 0; y < heights[x][z]; y++) {
        voxels.push([x, y, z]);
      }
    }
  }

  // Tier 3: occasional overhang / arch bridge for deeper orthographic step lines
  if (tier === 3 && gridSize >= 4) {
    const midY = gridSize - 1;
    const hasLeft = voxels.some(([x, y, z]) => x === 0 && y === midY && z === 1);
    const hasRight = voxels.some(([x, y, z]) => x === 2 && y === midY && z === 1);
    if (hasLeft && hasRight && !voxels.some(([x, y, z]) => x === 1 && y === midY && z === 1)) {
      voxels.push([1, midY, 1]);
    }
  }

  return voxels;
}

export function projectOrthographic(
  voxels: Vec3[],
  gridSize: number,
  axis: OrthoViewAxis,
): number[][] {
  const grid: number[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => 0),
  );

  for (const [x, y, z] of voxels) {
    let row = 0;
    let col = 0;
    let depth = 0;

    if (axis === 'front') {
      // Viewing from +Z toward -Z: +X right, +Y up
      col = x;
      row = gridSize - 1 - y;
      depth = z + 1;
    } else if (axis === 'top') {
      // Viewing from +Y toward -Y: +X right, +Z toward bottom
      col = x;
      row = z;
      depth = y + 1;
    } else {
      // Right view: viewing from +X toward -X: +Z on left, +Y up
      col = gridSize - 1 - z;
      row = gridSize - 1 - y;
      depth = x + 1;
    }

    if (row >= 0 && row < gridSize && col >= 0 && col < gridSize) {
      if (depth > grid[row][col]) {
        grid[row][col] = depth;
      }
    }
  }

  return grid;
}

function gridSig(cells: number[][]): string {
  return cells.map((r) => r.join(',')).join('|');
}

function mirrorHorizontally(cells: number[][]): number[][] {
  return cells.map((row) => [...row].reverse());
}

function rotate90CW(cells: number[][]): number[][] {
  const n = cells.length;
  const out = Array.from({ length: n }, () => Array.from({ length: n }, () => 0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[c][n - 1 - r] = cells[r][c];
    }
  }
  return out;
}

function mutateColumnHeight(cells: number[][], axis: OrthoViewAxis): number[][] {
  const n = cells.length;
  const copy = cells.map((r) => [...r]);

  if (axis === 'top') {
    // Flip one boundary cell or change depth step in top plan view
    for (let attempt = 0; attempt < 30; attempt++) {
      const r = Math.floor(Math.random() * n);
      const c = Math.floor(Math.random() * n);
      if (copy[r][c] > 0) {
        copy[r][c] = copy[r][c] === 1 ? 2 : copy[r][c] - 1;
        return copy;
      }
    }
  } else {
    // Adjust a column height or flatten a step line
    for (let attempt = 0; attempt < 30; attempt++) {
      const c = Math.floor(Math.random() * n);
      // Find topmost filled cell in column c
      let topR = -1;
      for (let r = 0; r < n; r++) {
        if (copy[r][c] > 0) {
          topR = r;
          break;
        }
      }
      if (topR > 0 && Math.random() < 0.5) {
        copy[topR - 1][c] = copy[topR][c];
        return copy;
      } else if (topR >= 0 && topR < n - 1) {
        copy[topR][c] = 0;
        return copy;
      }
    }
  }
  return copy;
}

function flattenDepthSteps(cells: number[][]): number[][] {
  const maxDepth = Math.max(1, ...cells.flat());
  return cells.map((row) => row.map((v) => (v > 0 ? maxDepth : 0)));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateOrthographicProblem(
  tier: DifficultyTier,
): OrthographicProblem {
  const gridSize = tier === 1 ? 3 : 4;
  const axes: OrthoViewAxis[] = ['front', 'top', 'right'];
  const axis = axes[Math.floor(Math.random() * axes.length)];

  let voxels: Vec3[] = [];
  let correctCells: number[][] = [];

  // Ensure the chosen solid produces a non-trivial asymmetric elevation
  for (let attempt = 0; attempt < 25; attempt++) {
    voxels = generateSteppedVoxelSolid(gridSize, tier);
    correctCells = projectOrthographic(voxels, gridSize, axis);
    const sig = gridSig(correctCells);
    const mirrorSig = gridSig(mirrorHorizontally(correctCells));
    const uniqueDepths = new Set(correctCells.flat().filter((v) => v > 0));
    if (sig !== mirrorSig && uniqueDepths.size >= 2) break;
  }

  const usedSigs = new Set<string>([gridSig(correctCells)]);
  const distractors: OrthoProjectionGrid[] = [];

  const tryAdd = (cells: number[][]) => {
    const sig = gridSig(cells);
    if (usedSigs.has(sig)) return false;
    usedSigs.add(sig);
    distractors.push({
      id: `ortho_dist_${distractors.length + 1}`,
      cols: gridSize,
      rows: gridSize,
      cells,
      isCorrect: false,
    });
    return true;
  };

  // Distractor 1: Horizontal mirror (classic left-vs-right or front-vs-back error)
  tryAdd(mirrorHorizontally(correctCells));
  // Distractor 2: Flattened depth (missing internal step seams)
  tryAdd(flattenDepthSteps(correctCells));
  // Distractor 3: Wrong viewing axis projection
  const otherAxes = axes.filter((a) => a !== axis);
  for (const oa of otherAxes) {
    if (distractors.length >= 3) break;
    tryAdd(projectOrthographic(voxels, gridSize, oa));
  }
  // Distractor 4: Rotated top view or perturbed column height
  if (distractors.length < 3 && axis === 'top') {
    tryAdd(rotate90CW(correctCells));
  }
  let guard = 0;
  while (distractors.length < 3 && guard < 40) {
    guard++;
    tryAdd(mutateColumnHeight(correctCells, axis));
  }

  const candidates: OrthoProjectionGrid[] = shuffle([
    {
      id: 'ortho_correct',
      cols: gridSize,
      rows: gridSize,
      cells: correctCells,
      isCorrect: true,
    },
    ...distractors.slice(0, 3),
  ]);

  const axisTitle =
    axis === 'front'
      ? 'Front Elevation (along cobalt arrow)'
      : axis === 'top'
        ? 'Top Plan View (looking straight down)'
        : 'Right-Side Elevation (along cobalt arrow)';

  return {
    id: `ortho_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    domain: 'orthographic',
    tier,
    prompt: `Select the exact 2D ${axisTitle}. Internal ink seams mark depth steps between closer and farther surfaces.`,
    axis,
    gridSize,
    voxels,
    candidates,
    correctIndex: candidates.findIndex((c) => c.isCorrect),
  };
}
