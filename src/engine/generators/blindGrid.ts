import {
  BlindGridProblem,
  CardinalHeading,
  DifficultyTier,
  GridMoveStep,
} from '../../types/spatial';

const HEADING_DELTAS: Record<CardinalHeading, [number, number]> = {
  0: [-1, 0],
  1: [0, 1],
  2: [1, 0],
  3: [0, -1],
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
  const gridSize = tier === 1 ? 5 : tier === 2 ? 6 : tier === 3 ? 7 : 8;
  const egocentric = tier >= 2;
  const stepCount = tier === 1 ? 4 : tier === 2 ? 5 : tier === 3 ? 6 : 7;
  const inspectDurationMs = tier === 1 ? 2600 : tier <= 3 ? 2800 : 2500;
  const stepIntervalMs =
    tier === 1 ? 1650 : tier === 2 ? 1800 : tier === 3 ? 1850 : 1700;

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

    for (let attempt = 0; attempt < 50; attempt++) {
      let nextHeading: CardinalHeading = curHeading;
      let moveHeading: CardinalHeading = curHeading;
      let instruction = '';
      const maxDist = tier >= 3 ? 3 : 2;
      const dist = 1 + Math.floor(Math.random() * maxDist);

      if (!egocentric) {
        nextHeading = Math.floor(Math.random() * 4) as CardinalHeading;
        if (s > 0 && nextHeading === ((curHeading + 2) % 4)) continue;
        moveHeading = nextHeading;
        instruction = `Move ${dist} ${HEADING_NAMES[nextHeading]}`;
      } else {
        const roll = Math.random();
        if (tier >= 3 && roll < 0.22) {
          // About-face 180° turn + advance
          nextHeading = ((curHeading + 2) % 4) as CardinalHeading;
          moveHeading = nextHeading;
          instruction = `About-face 180°, advance ${dist} ${dist === 1 ? 'cell' : 'cells'}`;
        } else if (tier === 4 && roll < 0.42) {
          // Backstep without turning heading! (High cognitive load)
          nextHeading = curHeading;
          moveHeading = ((curHeading + 2) % 4) as CardinalHeading;
          const backDist = Math.min(2, dist);
          const [dr, dc] = HEADING_DELTAS[moveHeading];
          const nr = curPos[0] + dr * backDist;
          const nc = curPos[1] + dc * backDist;
          if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;
          if (s === stepCount - 1 && nr === startPos[0] && nc === startPos[1]) continue;
          steps.push({
            instruction: `Step backward ${backDist} ${backDist === 1 ? 'cell' : 'cells'} (keep heading)`,
            from: [...curPos],
            to: [nr, nc],
            headingAfter: nextHeading,
          });
          for (let k = 1; k <= backDist; k++) {
            visitedPath.add(`${curPos[0] + dr * k},${curPos[1] + dc * k}`);
          }
          curPos = [nr, nc];
          curHeading = nextHeading;
          added = true;
          break;
        } else if (roll < 0.71) {
          nextHeading = ((curHeading + 1) % 4) as CardinalHeading;
          moveHeading = nextHeading;
          instruction = `Turn 90° Right, advance ${dist} ${dist === 1 ? 'cell' : 'cells'}`;
        } else {
          nextHeading = ((curHeading + 3) % 4) as CardinalHeading;
          moveHeading = nextHeading;
          instruction = `Turn 90° Left, advance ${dist} ${dist === 1 ? 'cell' : 'cells'}`;
        }
      }

      const [dr, dc] = HEADING_DELTAS[moveHeading];
      const nr = curPos[0] + dr * dist;
      const nc = curPos[1] + dc * dist;

      if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;
      if (s === stepCount - 1 && nr === startPos[0] && nc === startPos[1]) continue;

      steps.push({
        instruction,
        from: [...curPos],
        to: [nr, nc],
        headingAfter: nextHeading,
      });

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

  const landmarks: [number, number][] = [];
  const targetLandmarks = tier <= 2 ? 2 : 3;
  for (let attempt = 0; attempt < 80 && landmarks.length < targetLandmarks; attempt++) {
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
    prompt:
      tier === 4
        ? 'Follow the 8×8 path with left/right/around turns and steps backward while the board stays hidden, then click the ending square.'
        : egocentric
          ? 'Note the starting square and arrow direction. Follow each turn and step while the board is hidden, then click where you land.'
          : 'Note the starting square. Follow each compass move while the board is hidden, then click where you land.',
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
