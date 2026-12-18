import {
  BenchmarkSession,
  DifficultyTier,
  DomainBenchmarkSummary,
  DomainId,
  TrialRecord,
} from '../types/spatial';
import { DOMAIN_ORDER } from '../data/domains';

export interface RotationRegressionResult {
  points: { angleDeg: number; rtSec: number; correct: boolean }[];
  slopeSecPerDeg: number | null;
  interceptSec: number | null;
  velocityDegPerSec: number | null;
  rSquared: number | null;
}

export interface CalibrationBin {
  rating: number;
  expectedAccuracy: number; // 0..1 linear mapping of 1..5
  actualAccuracy: number | null; // 0..1
  count: number;
}

/**
 * Computes Shepard & Metzler (1971) linear regression of RT (seconds) on Angular Disparity (degrees)
 * using correct mental_rotation trials with valid angular disparity.
 */
export function computeRotationRegression(
  trials: TrialRecord[],
): RotationRegressionResult {
  const rotTrials = trials.filter(
    (t) =>
      t.domain === 'mental_rotation' &&
      typeof t.angularDisparityDeg === 'number' &&
      t.angularDisparityDeg > 0 &&
      !t.timedOut,
  );

  const points = rotTrials.map((t) => ({
    angleDeg: t.angularDisparityDeg!,
    rtSec: Number((t.reactionTimeMs / 1000).toFixed(2)),
    correct: t.correct,
  }));

  const correctPts = points.filter((p) => p.correct);
  if (correctPts.length < 2) {
    return {
      points,
      slopeSecPerDeg: null,
      interceptSec: null,
      velocityDegPerSec: null,
      rSquared: null,
    };
  }

  const n = correctPts.length;
  const meanX = correctPts.reduce((s, p) => s + p.angleDeg, 0) / n;
  const meanY = correctPts.reduce((s, p) => s + p.rtSec, 0) / n;

  let ssXY = 0;
  let ssXX = 0;
  let ssYY = 0;
  for (const p of correctPts) {
    const dx = p.angleDeg - meanX;
    const dy = p.rtSec - meanY;
    ssXY += dx * dy;
    ssXX += dx * dx;
    ssYY += dy * dy;
  }

  if (ssXX < 1e-6) {
    return {
      points,
      slopeSecPerDeg: null,
      interceptSec: null,
      velocityDegPerSec: null,
      rSquared: null,
    };
  }

  const slope = ssXY / ssXX;
  const intercept = meanY - slope * meanX;
  const rSquared =
    ssYY > 1e-6 ? Math.max(0, Math.min(1, (ssXY * ssXY) / (ssXX * ssYY))) : 0;

  // Mental rotation velocity in deg/sec (bounded to positive plausible physical range if slope > 0)
  const velocityDegPerSec =
    slope > 0.002 ? Math.min(400, Math.round(1 / slope)) : null;

  return {
    points,
    slopeSecPerDeg: slope,
    interceptSec: intercept,
    velocityDegPerSec,
    rSquared,
  };
}

/**
 * Computes Metacognitive Calibration: subjective vividness (1..5) vs objective accuracy.
 */
export function computeCalibration(trials: TrialRecord[]): {
  bins: CalibrationBin[];
  calibrationError: number | null;
  totalRated: number;
} {
  const rated = trials.filter(
    (t) => typeof t.vividnessRating === 'number' && t.vividnessRating >= 1 && t.vividnessRating <= 5,
  );

  const bins: CalibrationBin[] = [1, 2, 3, 4, 5].map((rating) => {
    const subset = rated.filter((t) => t.vividnessRating === rating);
    const expectedAccuracy = (rating - 1) / 4; // 0.0, 0.25, 0.50, 0.75, 1.0
    if (subset.length === 0) {
      return { rating, expectedAccuracy, actualAccuracy: null, count: 0 };
    }
    const actualAccuracy =
      subset.reduce((sum, t) => sum + t.partialScore, 0) / subset.length;
    return {
      rating,
      expectedAccuracy,
      actualAccuracy,
      count: subset.length,
    };
  });

  if (rated.length === 0) {
    return { bins, calibrationError: null, totalRated: 0 };
  }

  let weightedAbsErr = 0;
  for (const b of bins) {
    if (b.count > 0 && b.actualAccuracy !== null) {
      weightedAbsErr += Math.abs(b.actualAccuracy - b.expectedAccuracy) * b.count;
    }
  }

  return {
    bins,
    calibrationError: Number((weightedAbsErr / rated.length).toFixed(3)),
    totalRated: rated.length,
  };
}

/**
 * Computes a calibrated 0..100 psychometric score for a set of trials.
 * Combines objective precision (75% weight), difficulty tier bonus (10%), and speed efficiency (15%).
 */
export function scoreDomainTrials(trials: TrialRecord[]): number {
  if (trials.length === 0) return 0;

  let totalScore = 0;
  for (const t of trials) {
    const accuracyComponent = t.partialScore * 78;
    const speedRatio = Math.max(0, Math.min(1, 1 - t.reactionTimeMs / Math.max(1, t.timeLimitMs)));
    // Only award full speed bonus on accurate/mostly accurate responses to discourage guessing
    const speedComponent = t.partialScore >= 0.5 ? speedRatio * 14 * t.partialScore : 0;
    const tierBonus = t.partialScore >= 0.75 ? ((t.tier - 1) / 2) * 8 : 0;
    totalScore += Math.min(100, accuracyComponent + speedComponent + tierBonus);
  }

  return Math.round(totalScore / trials.length);
}

export function buildBenchmarkSession(
  trials: TrialRecord[],
  durationSec: number,
): BenchmarkSession {
  const domainSummaries = {} as Record<DomainId, DomainBenchmarkSummary>;
  let sumSubScores = 0;
  let activeDomains = 0;

  for (const domain of DOMAIN_ORDER) {
    const subset = trials.filter((t) => t.domain === domain);
    const accuracy =
      subset.length > 0
        ? subset.reduce((s, t) => s + t.partialScore, 0) / subset.length
        : 0;
    const avgReactionMs =
      subset.length > 0
        ? Math.round(subset.reduce((s, t) => s + t.reactionTimeMs, 0) / subset.length)
        : 0;
    const subScore = scoreDomainTrials(subset);
    domainSummaries[domain] = {
      domain,
      trials: subset.length,
      accuracy,
      avgReactionMs,
      subScore,
    };
    if (subset.length > 0) {
      sumSubScores += subScore;
      activeDomains += 1;
    }
  }

  const compositeScore =
    activeDomains > 0 ? Math.round(sumSubScores / activeDomains) : 0;
  const overallAccuracy =
    trials.length > 0
      ? trials.reduce((s, t) => s + t.partialScore, 0) / trials.length
      : 0;
  const avgReactionMs =
    trials.length > 0
      ? Math.round(trials.reduce((s, t) => s + t.reactionTimeMs, 0) / trials.length)
      : 0;

  const regression = computeRotationRegression(trials);
  const calibration = computeCalibration(trials);

  return {
    id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    completedAt: new Date().toISOString(),
    durationSec: Math.max(1, Math.round(durationSec)),
    compositeScore,
    overallAccuracy,
    avgReactionMs,
    rotationVelocityDegPerSec: regression.velocityDegPerSec,
    rotationRegressionR2: regression.rSquared,
    calibrationError: calibration.calibrationError,
    domainSummaries,
    trials,
  };
}

/**
 * Adaptive 2-up / 1-down staircase targeting ~75-80% desirable difficulty.
 */
export function nextAdaptiveTier(
  currentTier: DifficultyTier,
  recentOutcomes: boolean[],
): DifficultyTier {
  const window = recentOutcomes.slice(-4);
  if (window.length >= 3) {
    const last3 = window.slice(-3);
    if (last3.every(Boolean) && currentTier < 3) {
      return (currentTier + 1) as DifficultyTier;
    }
  }
  if (window.length >= 2) {
    const last2 = window.slice(-2);
    if (last2.every((x) => !x) && currentTier > 1) {
      return (currentTier - 1) as DifficultyTier;
    }
  }
  return currentTier;
}

export function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMs(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}
