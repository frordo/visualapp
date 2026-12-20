import {
  CubeRollingCandidate,
  CubeRollingProblem,
  DifficultyTier,
  RollDir,
  RollingCubeFaceState,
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

export interface FullDieState {
  top: number;
  bottom: number;
  front: number;
  back: number;
  right: number;
  left: number;
}

export function rollDieOnce(state: FullDieState, dir: RollDir): FullDieState {
  switch (dir) {
    case 'E':
      return {
        top: state.left,
        bottom: state.right,
        right: state.top,
        left: state.bottom,
        front: state.front,
        back: state.back,
      };
    case 'W':
      return {
        top: state.right,
        bottom: state.left,
        left: state.top,
        right: state.bottom,
        front: state.front,
        back: state.back,
      };
    case 'S':
      return {
        top: state.back,
        bottom: state.front,
        front: state.top,
        back: state.bottom,
        right: state.right,
        left: state.left,
      };
    case 'N':
      return {
        top: state.front,
        bottom: state.back,
        back: state.top,
        front: state.bottom,
        right: state.right,
        left: state.left,
      };
  }
}

export function createInitialDieState(triad: RollingCubeFaceState): FullDieState {
  return {
    top: triad.top,
    bottom: 7 - triad.top,
    front: triad.front,
    back: 7 - triad.front,
    right: triad.right,
    left: 7 - triad.right,
  };
}

function randomStandardDieState(): FullDieState {
  // Start from standard right-handed die (1 top, 2 front, 3 right) and apply random valid rolls
  let cur: FullDieState = {
    top: 1,
    bottom: 6,
    front: 2,
    back: 5,
    right: 3,
    left: 4,
  };
  const dirs: RollDir[] = ['N', 'S', 'E', 'W'];
  for (let i = 0; i < 8; i++) {
    cur = rollDieOnce(cur, pick(dirs));
  }
  return cur;
}

function buildRollPath(
  gridSize: number,
  stepCount: number,
  encourageLoop: boolean,
): { startCell: [number, number]; pathCells: [number, number][]; moves: RollDir[] } {
  const delta: Record<RollDir, [number, number]> = {
    N: [-1, 0],
    S: [1, 0],
    E: [0, 1],
    W: [0, -1],
  };
  const opposite: Record<RollDir, RollDir> = {
    N: 'S',
    S: 'N',
    E: 'W',
    W: 'E',
  };

  for (let attempt = 0; attempt < 80; attempt++) {
    const startR = Math.floor(Math.random() * gridSize);
    const startC = Math.floor(Math.random() * gridSize);
    const cells: [number, number][] = [[startR, startC]];
    const moves: RollDir[] = [];
    const visited = new Set<string>([`${startR},${startC}`]);

    let r = startR;
    let c = startC;
    let ok = true;

    for (let s = 0; s < stepCount; s++) {
      const prevDir = moves.length > 0 ? moves[moves.length - 1] : null;
      const options = (['N', 'S', 'E', 'W'] as RollDir[]).filter((d) => {
        if (prevDir && d === opposite[prevDir]) return false; // Never immediately backtrack
        const nr = r + delta[d][0];
        const nc = c + delta[d][1];
        if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) return false;
        // Allow closing a holonomy loop on the final step in Tier 3-4, otherwise prefer self-avoiding paths
        if (encourageLoop && s === stepCount - 1 && nr === startR && nc === startC) {
          return true;
        }
        return !visited.has(`${nr},${nc}`);
      });

      if (options.length === 0) {
        ok = false;
        break;
      }

      // Encourage turns (90° bends) so rolls are genuinely non-commutative!
      const turns = prevDir ? options.filter((d) => d !== prevDir) : options;
      const chosen =
        turns.length > 0 && Math.random() < 0.72 ? pick(turns) : pick(options);

      moves.push(chosen);
      r += delta[chosen][0];
      c += delta[chosen][1];
      cells.push([r, c]);
      visited.add(`${r},${c}`);
    }

    // Require at least 1 turn in Tier 1, 2 turns in Tier 2, 3+ turns in Tier 3-4
    let turnCount = 0;
    for (let i = 1; i < moves.length; i++) {
      if (moves[i] !== moves[i - 1]) turnCount++;
    }
    if (ok && turnCount >= Math.min(3, Math.floor(stepCount / 2))) {
      return { startCell: [startR, startC], pathCells: cells, moves };
    }
  }

  // Deterministic guaranteed winding path fallback
  const fallbackMoves: RollDir[] =
    stepCount <= 3
      ? ['E', 'S', 'E']
      : stepCount <= 5
        ? ['E', 'S', 'S', 'W', 'N']
        : ['E', 'E', 'S', 'S', 'W', 'N', 'W'];
  let r = 0;
  let c = 0;
  const cells: [number, number][] = [[r, c]];
  const deltaMap: Record<RollDir, [number, number]> = {
    N: [-1, 0],
    S: [1, 0],
    E: [0, 1],
    W: [0, -1],
  };
  for (const m of fallbackMoves.slice(0, stepCount)) {
    r += deltaMap[m][0];
    c += deltaMap[m][1];
    cells.push([r, c]);
  }
  return { startCell: [0, 0], pathCells: cells, moves: fallbackMoves.slice(0, stepCount) };
}

export function generateCubeRollingProblem(
  tier: DifficultyTier,
): CubeRollingProblem {
  const gridSize = tier <= 2 ? 4 : 5;
  const stepCount = tier === 1 ? 3 : tier === 2 ? 4 : tier === 3 ? 5 : 7;
  const showFullTriad = tier >= 3;

  const initialFull = randomStandardDieState();
  const initialState: RollingCubeFaceState = {
    top: initialFull.top,
    front: initialFull.front,
    right: initialFull.right,
  };

  const { startCell, pathCells, moves } = buildRollPath(
    gridSize,
    stepCount,
    tier >= 3 && Math.random() < 0.45,
  );

  let cur = initialFull;
  for (const m of moves) {
    cur = rollDieOnce(cur, m);
  }
  const finalState = cur;

  const distractors: {
    top: number;
    front: number;
    right: number;
    reason: string;
  }[] = [];

  if (!showFullTriad) {
    // Tiers 1–2: Test exact TOP face among 4 distinct pip numbers (1..6)
    const usedTop = new Set<number>([finalState.top]);
    const pool = shuffle([
      { face: finalState.bottom, reason: 'Opposite bottom face (off by 180° roll)' },
      { face: finalState.front, reason: 'Front face instead of top (missed final tilt)' },
      { face: finalState.back, reason: 'Back face (rolled in reversed direction)' },
      { face: finalState.right, reason: 'Right face (side-axis confusion)' },
      { face: finalState.left, reason: 'Left face (side-axis confusion)' },
    ]);
    for (const item of pool) {
      if (distractors.length >= 3) break;
      if (usedTop.has(item.face)) continue;
      usedTop.add(item.face);
      distractors.push({
        top: item.face,
        front: finalState.front,
        right: finalState.right,
        reason: item.reason,
      });
    }
  } else {
    // Tiers 3–4: Test FULL 3D SO(3) orientation (Top + Front + Right triad)!
    const keyOf = (t: number, f: number, r: number) => `${t}-${f}-${r}`;
    const used = new Set<string>([
      keyOf(finalState.top, finalState.front, finalState.right),
    ]);

    const tryAddState = (s: FullDieState, reason: string) => {
      const k = keyOf(s.top, s.front, s.right);
      if (used.has(k)) return;
      used.add(k);
      distractors.push({
        top: s.top,
        front: s.front,
        right: s.right,
        reason,
      });
    };

    // Distractor 1 (DEADLY!): Exact SAME Top face, rotated 90° around vertical Y axis (yaw error!)
    tryAddState(
      {
        top: finalState.top,
        bottom: finalState.bottom,
        front: finalState.right,
        right: finalState.back,
        back: finalState.left,
        left: finalState.front,
      },
      'Right top face, but the side faces are rotated 90°',
    );

    // Distractor 2: Same top face rotated 180° around Y (or one step short)
    if (tier === 4) {
      tryAddState(
        {
          top: finalState.top,
          bottom: finalState.bottom,
          front: finalState.back,
          back: finalState.front,
          right: finalState.left,
          left: finalState.right,
        },
        'Right top face, but front and right are turned 180°',
      );
    }

    // Distractor 3: State 1 step BEFORE the end (missed final roll)
    let oneShort = initialFull;
    for (let i = 0; i < moves.length - 1; i++) {
      oneShort = rollDieOnce(oneShort, moves[i]);
    }
    tryAddState(oneShort, 'Position one roll before the end');

    // Distractor 4: Reversed-order execution
    let revCur = initialFull;
    for (const m of [...moves].reverse()) {
      revCur = rollDieOnce(revCur, m);
    }
    tryAddState(revCur, 'Result of rolling in the opposite order');

    // Fillers: single extra roll from final state
    for (const d of ['N', 'S', 'E', 'W'] as RollDir[]) {
      if (distractors.length >= 3) break;
      tryAddState(
        rollDieOnce(finalState, d),
        `Rolled one extra step ${d} past the end`,
      );
    }
  }

  const rawCandidates: CubeRollingCandidate[] = shuffle([
    {
      id: 'cr_correct',
      top: finalState.top,
      front: finalState.front,
      right: finalState.right,
      showFullTriad,
      isCorrect: true,
      reason: showFullTriad
        ? `Final pose: Top ${finalState.top}, Front ${finalState.front}, Right ${finalState.right}`
        : `Face ${finalState.top} ends up on top`,
    },
    ...distractors.slice(0, 3).map((d, idx) => ({
      id: `cr_dist_${idx}`,
      top: d.top,
      front: d.front,
      right: d.right,
      showFullTriad,
      isCorrect: false,
      reason: d.reason,
    })),
  ]);

  const correctIndex = rawCandidates.findIndex((c) => c.isCorrect);

  return {
    id: `cr_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    domain: 'cube_rolling',
    tier,
    prompt: showFullTriad
      ? `Roll the die along the ${moves.length}-step blue path (${moves.join(' → ')}). Opposite faces add up to 7. Which Top, Front, and Right faces do you end with?`
      : `Roll the die along the ${moves.length}-step blue path (${moves.join(' → ')}). Opposite faces add up to 7. Which face ends up on top?`,
    gridSize,
    startCell,
    pathCells,
    moves,
    initialState,
    candidates: rawCandidates,
    correctIndex,
  };
}
