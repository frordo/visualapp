import { DifficultyTier, DomainId, SpatialProblem } from '../../types/spatial';
import { generateMentalRotationProblem } from './mentalRotation';
import { generateCubeFoldingProblem } from './cubeFolding';
import { generateCrossSectionProblem } from './crossSections';
import { generateOrthographicProblem } from './orthographic';
import { generatePaperFoldingProblem } from './paperFolding';
import { generatePerspectiveTakingProblem } from './perspectiveTaking';
import { generateBlockAssemblyProblem } from './blockAssembly';
import { generateOctagonFlipProblem } from './octagonFlip';
import { generateCubeRollingProblem } from './cubeRolling';
import { generateMentalWhiteboardProblem } from './mentalWhiteboard';
import { generateBlindGridProblem } from './blindGrid';

export function generateProblem(
  domain: DomainId,
  tier: DifficultyTier,
  opts?: { forcedAngleDeg?: number },
): SpatialProblem {
  switch (domain) {
    case 'mental_rotation':
      return generateMentalRotationProblem(tier, opts?.forcedAngleDeg);
    case 'cube_folding':
      return generateCubeFoldingProblem(tier);
    case 'cross_sections':
      return generateCrossSectionProblem(tier);
    case 'orthographic':
      return generateOrthographicProblem(tier);
    case 'paper_folding':
      return generatePaperFoldingProblem(tier);
    case 'perspective_taking':
      return generatePerspectiveTakingProblem(tier);
    case 'block_assembly':
      return generateBlockAssemblyProblem(tier);
    case 'octagon_flip':
      return generateOctagonFlipProblem(tier);
    case 'cube_rolling':
      return generateCubeRollingProblem(tier);
    case 'mental_whiteboard':
      return generateMentalWhiteboardProblem(tier);
    case 'blind_grid':
      return generateBlindGridProblem(tier);
  }
}

export type BenchmarkTrack = 'standard' | 'advanced';

/**
 * Generates a standardized 22-item Formal Psychometric Benchmark Battery across all 11 spatial domains:
 * - 'standard': Tiers 1 and 3 across all 11 domains (2 items per domain)
 * - 'advanced': Tiers 3 and 4 (Master) across all 11 domains (2 items per domain)
 */
export function generateBenchmarkBattery(
  track: BenchmarkTrack = 'standard',
): SpatialProblem[] {
  const rotationAngles: [number, number] =
    track === 'advanced' ? [75, 165] : [60, 150];
  const tiers: [DifficultyTier, DifficultyTier] =
    track === 'advanced' ? [3, 4] : [1, 3];
  const battery: SpatialProblem[] = [];

  for (let round = 0; round < 2; round++) {
    const tier = tiers[round];
    battery.push(
      generateProblem('mental_rotation', tier, {
        forcedAngleDeg: rotationAngles[round],
      }),
    );
    battery.push(generateProblem('cube_folding', tier));
    battery.push(generateProblem('cross_sections', tier));
    battery.push(generateProblem('orthographic', tier));
    battery.push(generateProblem('paper_folding', tier));
    battery.push(generateProblem('perspective_taking', tier));
    battery.push(generateProblem('block_assembly', tier));
    battery.push(generateProblem('octagon_flip', tier));
    battery.push(generateProblem('cube_rolling', tier));
    battery.push(generateProblem('mental_whiteboard', tier));
    battery.push(generateProblem('blind_grid', tier));
  }

  return battery;
}
