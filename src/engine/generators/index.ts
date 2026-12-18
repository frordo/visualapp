import { DifficultyTier, DomainId, SpatialProblem } from '../../types/spatial';
import { generateMentalRotationProblem } from './mentalRotation';
import { generateCubeFoldingProblem } from './cubeFolding';
import { generateCrossSectionProblem } from './crossSections';
import { generateOrthographicProblem } from './orthographic';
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
    case 'mental_whiteboard':
      return generateMentalWhiteboardProblem(tier);
    case 'blind_grid':
      return generateBlindGridProblem(tier);
  }
}

/**
 * Generates a standardized 18-item Formal Psychometric Benchmark Battery:
 * 3 calibrated items per domain (Tier 1, Tier 2, Tier 3), interleaved across domains
 * so fatigue is balanced and mental_rotation spans 45°, 105°, and 165° for clean
 * Shepard-Metzler RT-vs-angle linear regression.
 */
export function generateBenchmarkBattery(): SpatialProblem[] {
  const rotationAngles: [number, number, number] = [45, 105, 165];
  const tiers: DifficultyTier[] = [1, 2, 3];
  const battery: SpatialProblem[] = [];

  for (let round = 0; round < 3; round++) {
    const tier = tiers[round];
    battery.push(
      generateProblem('mental_rotation', tier, {
        forcedAngleDeg: rotationAngles[round],
      }),
    );
    battery.push(generateProblem('cube_folding', tier));
    battery.push(generateProblem('cross_sections', tier));
    battery.push(generateProblem('orthographic', tier));
    battery.push(generateProblem('mental_whiteboard', tier));
    battery.push(generateProblem('blind_grid', tier));
  }

  return battery;
}
