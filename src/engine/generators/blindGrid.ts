import {
  BlindGridProblem,
  CardinalHeading,
  DifficultyTier,
  GridMoveStep,
} from '../../types/spatial';

const HEADING_DELTAS: Record<CardinalHeading, [number, number]> = {
  0: [-1, 0], // North (row - 1)
  1: [0, 1],  // East (col + 1)
  2: [1, 0],  // South (row + 1)
  3: [0, -1], // West (col - 1)
};

const HEADING_NAMES: Record<CardinalHeading, string> = {
  0: 'North',
  1: 'East',
  2: 'South',
  3: 'West',
};

export function generateBlindGridProblem(
  tier: DifficultyTier,
): BlindGridProblem {
  const gridSize = tier === 1 ? 5 : tier === 2 ? 6 : 7;
  const egocentric = tier >= 2;
  const stepCount = tier === 1 ? 4 : tier === 2 ? 4 : 5;
  const inspectDurationMs = tier === 1 ? 2600 : 3000;
  const stepIntervalMs = tier === 1 ? 1650 : tier === 2 ? 1850 : 1950;

  // Start near center for balanced maneuverability
  const center = Math.floor(gridSize / 2);
  const startPos: [number, number] = [
    Math.max(1, Math.min(gridSize - 2, center + Math.floor(Math.random() * 3) - 1)),
    Math.max(1, Math.min(gridSize - 2, center + Math.floor(Math.random() * 3) - 1)),
  ];
  const startHeading = Math.floor(Math.random() * 4) as CardinalHeading;

  const steps: GridMoveStep[] = [];
  let curPos: [number, number] = [...startPos];
  let curHeading: CardinalHeading = startHeading;
  const visitedPath = new Set<string>([`${curPos[0]},${curPos[1]}`]);

  for (let s = 0; s < stepCount; s++) {
    let added = false;

    for (let attempt = 0; attempt < 40; attempt++) {
      let nextHeading: CardinalHeading = curHeading;
      let turnPrefix = '';

      if (!egocentric) {
        // Cardinal mode: pick a direction distinct from exact backtracking on consecutive steps
        const candidates: CardinalHeading[] = [0, 1, 2, 3];
        nextHeading = candidates[Math.floor(Math.random() * 4)];
        if (s > 0 && nextHeading === ((curHeading + 2) % 4)) continue;
      } else {
        // Egocentric mode: Turn Left, Turn Right, or Continue Forward (no back-to-back identical forward)
        const turnRoll = Math.random();
        if (s === 0 && turnRoll < 0.35) {
          nextHeading = curHeading;
          turnPrefix = 'Advance ';
        } else if (turnRoll < 0.5) {
          nextHeading = ((curHeading + 1) % 4) as CardinalHeading;
          turnPrefix = 'Turn 90° Right, advance ';
        } else {
          nextHeading = ((curHeading + 3) % 4) as CardinalHeading;
          turnPrefix = 'Turn 90° Left, advance ';
        }
      }

      const [dr, dc] = HEADING_DELTAS[nextHeading];
      const maxDist = tier === 3 ? 3 : 2;
      const dist = 1 + Math.floor(Math.random() * maxDist);
      const nr = curPos[0] + dr * dist;
      const nc = curPos[1] + dc * dist;

      if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;
      // Avoid ending right back on startPos on final step
      if (s === stepCount - 1 && nr === startPos[0] && nc === startPos[1]) continue;

      const instruction = egocentric
        ? `${turnPrefix}${dist} ${dist === 1 ? 'cell' : 'cells'}`
        : `Move ${dist} ${HEADING_NAMES[nextHeading]}`;

      steps.push({
        instruction,
        from: [...curPos],
        to: [nr, nc],
        headingAfter: nextHeading,
      });

      // Mark traversed cells so landmarks don't collide with path
      for (let k = 1; k <= dist; k++) {
        visitedPath.add(`${curPos[0] + dr * k},${curPos[1] + dc * k}`);
      }

      curPos = [nr, nc];
      curHeading = nextHeading;
      added = true;
      break;
    }

    if (!added) break;
  }

  // Place 2-3 architectural reference landmarks off the path for extrinsic spatial anchoring
  const landmarks: [number, number][] = [];
  const targetLandmarks = tier === 1 ? 2 : 3;
  for (let attempt = 0; attempt < 60 && landmarks.length < targetLandmarks; attempt++) {
    const lr = Math.floor(Math.random() * gridSize);
    const lc = Math.floor(Math.random() * gridSize);
    const key = `${lr},${lc}`;
    if (
      !visitedPath.has(key) &&
      !landmarks.some(([r, c]) => r === lr && c === lc)
    ) {
      landmarks.push([lr, lc]);
    }
  }

  return {
    id: `bg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    domain: 'blind_grid',
    tier,
    prompt: egocentric
      ? 'Memorize the marker start cell and heading arrow. Track each relative turn mentally while the grid hides, then plot the final coordinate.'
      : 'Memorize the marker start cell. Track each compass movement mentally while the grid hides, then plot the final coordinate.',
    gridSize,
    egocentric,
    startPos,
    startHeading,
    landmarks,
    steps,
    targetPos: curPos,
    inspectDurationMs,
    stepIntervalMs,
  };
}
