import {
  DifficultyTier,
  OrthographicProblem,
  OrthoProjectionGrid,
  OrthoViewAxis,
  Vec3,
} from '../../types/spatial';

function generateSteppedVoxelSolid(gridSize: number, tier: DifficultyTier): Vec3[] {
  const heights: number[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => 0),
  );

  const density =
    tier === 1 ? 0.58 : tier === 2 ? 0.65 : tier === 3 ? 0.68 : 0.64;
  const activeCols = Math.max(4, Math.floor(gridSize * gridSize * density));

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

  const [hx, hz] = cells[0];
  heights[hx][hz] = gridSize;
  if (cells.length > 2) {
    const [lx, lz] = cells[cells.length - 1];
    heights[lx][lz] = 1;
  }

  const voxels: Vec3[] = [];
  const occ = new Set<string>();
  const addVox = (x: number, y: number, z: number) => {
    const k = `${x},${y},${z}`;
    if (!occ.has(k)) {
      occ.add(k);
      voxels.push([x, y, z]);
    }
  };

  for (let x = 0; x < gridSize; x++) {
    for (let z = 0; z < gridSize; z++) {
      for (let y = 0; y < heights[x][z]; y++) {
        addVox(x, y, z);
      }
    }
  }

  // Tier 3-4: add cantilevered architectural overhang / skybridge to create tricky step seams
  if (tier >= 3 && gridSize >= 4) {
    const topY = gridSize - 1;
    for (let x = 1; x < gridSize - 1; x++) {
      for (let z = 0; z < gridSize; z++) {
        if (
          occ.has(`${x - 1},${topY},${z}`) &&
          !occ.has(`${x},${topY},${z}`) &&
          !occ.has(`${x},${topY - 1},${z}`)
        ) {
          addVox(x, topY, z);
          break;
        }
      }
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
      col = x;
      row = gridSize - 1 - y;
      depth = z + 1;
    } else if (axis === 'top') {
      col = x;
      row = z;
      depth = y + 1;
    } else {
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

/**
 * Surgical Tier 3-4 distractor: preserves the EXACT outer silhouette,
 * but alters ONE internal depth step so a blue seam line shifts or disappears!
 */
function mutateSingleDepthSeam(cells: number[][]): number[][] {
  const n = cells.length;
  const copy = cells.map((r) => [...r]);
  const maxD = Math.max(2, ...copy.flat());
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = Math.floor(Math.random() * n);
    const c = Math.floor(Math.random() * n);
    const cur = copy[r][c];
    if (cur === 0) continue;
    // Match an orthogonal filled neighbor's depth or shift by 1
    const neighbors = [
      r > 0 ? copy[r - 1][c] : 0,
      r < n - 1 ? copy[r + 1][c] : 0,
      c > 0 ? copy[r][c - 1] : 0,
      c < n - 1 ? copy[r][c + 1] : 0,
    ].filter((v) => v > 0 && v !== cur);
    if (neighbors.length > 0) {
      copy[r][c] = neighbors[0];
      return copy;
    } else if (cur < maxD) {
      copy[r][c] = cur + 1;
      return copy;
    }
  }
  return copy;
}

function mutateColumnHeight(cells: number[][], axis: OrthoViewAxis): number[][] {
  const n = cells.length;
  const copy = cells.map((r) => [...r]);

  if (axis === 'top') {
    for (let attempt = 0; attempt < 30; attempt++) {
      const r = Math.floor(Math.random() * n);
      const c = Math.floor(Math.random() * n);
      if (copy[r][c] > 0) {
        copy[r][c] = copy[r][c] === 1 ? 2 : copy[r][c] - 1;
        return copy;
      }
    }
  } else {
    for (let attempt = 0; attempt < 30; attempt++) {
      const c = Math.floor(Math.random() * n);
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
  const gridSize = tier === 1 ? 3 : tier <= 3 ? 4 : 5;
  const axes: OrthoViewAxis[] = ['front', 'top', 'right'];
  const axis = axes[Math.floor(Math.random() * axes.length)];

  let voxels: Vec3[] = [];
  let correctCells: number[][] = [];

  for (let attempt = 0; attempt < 25; attempt++) {
    voxels = generateSteppedVoxelSolid(gridSize, tier);
    correctCells = projectOrthographic(voxels, gridSize, axis);
    const sig = gridSig(correctCells);
    const mirrorSig = gridSig(mirrorHorizontally(correctCells));
    const uniqueDepths = new Set(correctCells.flat().filter((v) => v > 0));
    if (sig !== mirrorSig && uniqueDepths.size >= (tier >= 3 ? 3 : 2)) break;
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

  if (tier >= 3) {
    // Master distractors: preserve silhouette and surgically shift internal depth seams!
    tryAdd(mutateSingleDepthSeam(correctCells));
    tryAdd(mutateSingleDepthSeam(mutateSingleDepthSeam(correctCells)));
    tryAdd(mirrorHorizontally(correctCells));
  } else {
    tryAdd(mirrorHorizontally(correctCells));
    tryAdd(flattenDepthSteps(correctCells));
    const otherAxes = axes.filter((a) => a !== axis);
    for (const oa of otherAxes) {
      if (distractors.length >= 3) break;
      tryAdd(projectOrthographic(voxels, gridSize, oa));
    }
  }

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
      ? 'front view (looking along the blue arrow)'
      : axis === 'top'
        ? 'top view (looking straight down)'
        : 'right-side view (looking along the blue arrow)';

  return {
    id: `ortho_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    domain: 'orthographic',
    tier,
    prompt: `Pick the matching ${gridSize}×${gridSize} ${axisTitle}. Blue inner lines show where neighboring blocks sit at different depths.`,
    axis,
    gridSize,
    voxels,
    candidates,
    correctIndex: candidates.findIndex((c) => c.isCorrect),
  };
}
