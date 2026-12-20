import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  BenchmarkSession,
  SpatialProblem,
  TrialRecord,
} from '../../types/spatial';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { BenchmarkTrack, generateBenchmarkBattery } from '../../engine/generators';
import { buildBenchmarkSession, formatDuration } from '../../engine/psychometrics';
import { SpatialChoiceStage } from './SpatialChoiceStage';
import {
  BlindGridStage,
  CanvasSubmissionResult,
  MentalWhiteboardStage,
} from './MentalCanvasStages';

interface BenchmarkRunnerProps {
  onComplete: (session: BenchmarkSession) => void;
  onCancel: () => void;
}

type TimingMode = 'untimed' | 'timed';

export const BenchmarkRunner: React.FC<BenchmarkRunnerProps> = ({
  onComplete,
  onCancel,
}) => {
  const [stage, setStage] = useState<'briefing' | 'running'>('briefing');
  const [track, setTrack] = useState<BenchmarkTrack>('standard');
  const [timingMode, setTimingMode] = useState<TimingMode>('untimed');
  const [battery, setBattery] = useState<SpatialProblem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [trials, setTrials] = useState<TrialRecord[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [itemSubmitted, setItemSubmitted] = useState(false);
  const [forceSubmitSignal, setForceSubmitSignal] = useState(0);
  const [confirmAbort, setConfirmAbort] = useState(false);

  const problem = battery[currentIndex];
  const sessionStartRef = useRef<number>(0);
  const responseStartRef = useRef<number>(0);
  const timerPausedRef = useRef<boolean>(false);
  const [remainingSec, setRemainingSec] = useState<number>(35);

  const startBattery = () => {
    const items = generateBenchmarkBattery(track);
    setBattery(items);
    setCurrentIndex(0);
    setTrials([]);
    setSelectedChoice(null);
    setItemSubmitted(false);
    setForceSubmitSignal(0);
    setConfirmAbort(false);
    sessionStartRef.current = performance.now();
    setStage('running');
  };

  useEffect(() => {
    if (stage !== 'running' || !problem) return;
    const limitSec = DOMAINS[problem.domain].timeLimitSec[problem.tier];
    setRemainingSec(limitSec);
    setSelectedChoice(null);
    setItemSubmitted(false);
    setForceSubmitSignal(0);

    const isPhased =
      problem.domain === 'mental_whiteboard' || problem.domain === 'blind_grid';
    timerPausedRef.current = isPhased;
    responseStartRef.current = performance.now();
  }, [stage, currentIndex, problem?.id]);

  // Countdown tick only in timed mode
  useEffect(() => {
    if (stage !== 'running' || !problem || itemSubmitted || timingMode !== 'timed') {
      return;
    }
    const interval = window.setInterval(() => {
      if (timerPausedRef.current) return;
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (
            problem.domain === 'mental_whiteboard' ||
            problem.domain === 'blind_grid'
          ) {
            setForceSubmitSignal((s) => s + 1);
          } else {
            commitTrial({
              correct: false,
              partialScore: 0,
              timedOut: true,
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [stage, currentIndex, problem?.id, itemSubmitted, timingMode]);

  const commitTrial = useCallback(
    (outcome: {
      correct: boolean;
      partialScore: number;
      timedOut: boolean;
    }) => {
      if (!problem || itemSubmitted) return;
      setItemSubmitted(true);

      const timeLimitMs = DOMAINS[problem.domain].timeLimitSec[problem.tier] * 1000;
      const rawRt = Math.max(
        250,
        Math.round(performance.now() - responseStartRef.current),
      );
      const reactionTimeMs = outcome.timedOut
        ? timeLimitMs
        : timingMode === 'timed'
          ? Math.min(timeLimitMs, rawRt)
          : rawRt;

      const record: TrialRecord = {
        id: `tr_${Date.now()}_${currentIndex}`,
        domain: problem.domain,
        tier: problem.tier,
        correct: outcome.correct,
        partialScore: outcome.partialScore,
        reactionTimeMs,
        timeLimitMs,
        timedOut: outcome.timedOut,
        angularDisparityDeg:
          problem.domain === 'mental_rotation'
            ? problem.angularDisparityDeg
            : undefined,
        timestamp: new Date().toISOString(),
      };

      const nextTrials = [...trials, record];
      setTrials(nextTrials);

      window.setTimeout(() => {
        if (currentIndex + 1 >= battery.length) {
          const totalDurationSec = (performance.now() - sessionStartRef.current) / 1000;
          const completed = buildBenchmarkSession(nextTrials, totalDurationSec);
          onComplete(completed);
        } else {
          setCurrentIndex((i) => i + 1);
        }
      }, 280);
    },
    [
      problem,
      itemSubmitted,
      currentIndex,
      timingMode,
      trials,
      battery.length,
      onComplete,
    ],
  );

  const handleSelectChoice = useCallback(
    (idx: number) => {
      if (!problem || itemSubmitted) return;
      if (
        problem.domain === 'mental_whiteboard' ||
        problem.domain === 'blind_grid'
      ) {
        return;
      }
      setSelectedChoice(idx);
      const correct = idx === problem.correctIndex;
      commitTrial({
        correct,
        partialScore: correct ? 1 : 0,
        timedOut: false,
      });
    },
    [problem, itemSubmitted, commitTrial],
  );

  const handleCanvasReady = useCallback(() => {
    timerPausedRef.current = false;
    responseStartRef.current = performance.now();
  }, []);

  const handleCanvasSubmit = useCallback(
    (res: CanvasSubmissionResult) => {
      commitTrial({
        correct: res.correct,
        partialScore: res.partialScore,
        timedOut: timingMode === 'timed' && remainingSec <= 0,
      });
    },
    [commitTrial, timingMode, remainingSec],
  );

  if (stage === 'briefing') {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
        <div className="border border-rule bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-rule pb-6">
            <p className="text-xs text-ink-muted">
              22 puzzles · 2 from each category
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              Mixed Puzzle Set
            </h1>
            <p className="text-sm sm:text-base text-ink-muted max-w-2xl leading-relaxed">
              Work through a full mix of all 11 puzzle types in one sitting. Your accuracy and time for each category are saved locally so you can see which types feel easier or harder over time.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTrack('standard')}
              className={`border p-4 text-left transition-colors ${
                track === 'standard'
                  ? 'border-blueprint bg-blueprint-soft/50 ring-1 ring-blueprint'
                  : 'border-rule bg-paper hover:border-rule-strong'
              }`}
            >
              <div className="text-xs text-blueprint mb-1">Levels 1 and 3</div>
              <div className="text-sm font-semibold text-ink">Standard mix</div>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Starts with simpler puzzles and mixes in harder ones across all 11 categories.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTrack('advanced')}
              className={`border p-4 text-left transition-colors ${
                track === 'advanced'
                  ? 'border-blueprint bg-blueprint-soft/50 ring-1 ring-blueprint'
                  : 'border-rule bg-paper hover:border-rule-strong'
              }`}
            >
              <div className="text-xs text-blueprint mb-1">Levels 3 and 4</div>
              <div className="text-sm font-semibold text-ink">Harder mix</div>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Single-color 3D block rotations, diagonal octagon flips, longer die paths, and multi-step grid transforms.
              </p>
            </button>
          </div>

          <div className="border border-rule bg-paper p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-ink">Pacing</p>
              <p className="text-xs text-ink-muted mt-0.5">
                Choose Untimed to work at your own pace, or Timed to add a per-puzzle countdown.
              </p>
            </div>
            <div className="flex items-center gap-1 bg-white p-1 border border-rule shrink-0">
              {(['untimed', 'timed'] as TimingMode[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTimingMode(opt)}
                  className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap ${
                    timingMode === opt
                      ? 'bg-ink text-white font-medium'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt === 'untimed' ? 'Untimed' : 'Timed'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DOMAIN_ORDER.map((id) => {
              const d = DOMAINS[id];
              const lowT = track === 'advanced' ? 3 : 1;
              const highT = track === 'advanced' ? 4 : 3;
              return (
                <div key={id} className="border border-rule bg-paper p-3.5">
                  <div className="text-xs text-ink-muted mb-0.5">
                    {d.category}
                  </div>
                  <div className="text-sm font-medium text-ink mb-0.5">
                    {d.title}
                  </div>
                  <div className="text-xs text-ink-muted">
                    {timingMode === 'timed'
                      ? `2 puzzles · ${d.timeLimitSec[lowT]}–${d.timeLimitSec[highT]}s each`
                      : '2 puzzles · untimed'}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="text-xs text-ink-muted">
              Usually takes 7–10 minutes · Keys 1–4 pick options
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 text-sm border border-rule bg-white text-ink hover:bg-parchment transition-colors whitespace-nowrap"
              >
                Back
              </button>
              <button
                type="button"
                onClick={startBattery}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
              >
                {timingMode === 'timed' ? 'Start timed set' : 'Start untimed set'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!problem) return null;

  const domainMeta = DOMAINS[problem.domain];
  const isUrgent =
    timingMode === 'timed' && remainingSec <= 8 && !timerPausedRef.current;

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-5">
      <div className="border border-rule bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="font-medium text-ink tabular-nums">
            Puzzle {currentIndex + 1} of {battery.length}
          </span>
          <span className="text-rule-strong">·</span>
          <span className="text-ink">{domainMeta.title}</span>
          <span className="text-rule-strong">·</span>
          <span className="text-ink-muted">Level {problem.tier}</span>
        </div>

        <div className="flex items-center gap-4">
          {timingMode === 'timed' ? (
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-medium tabular-nums ${
                isUrgent ? 'text-crimson' : 'text-ink'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatDuration(remainingSec)}</span>
            </div>
          ) : (
            <span className="text-xs text-ink-muted">Untimed</span>
          )}

          {!confirmAbort ? (
            <button
              type="button"
              onClick={() => setConfirmAbort(true)}
              className="text-xs text-ink-muted hover:text-crimson transition-colors whitespace-nowrap"
            >
              Leave set
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-crimson inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Stop this run?
              </span>
              <button
                type="button"
                onClick={onCancel}
                className="px-2.5 py-1 bg-crimson text-white hover:opacity-90"
              >
                Leave
              </button>
              <button
                type="button"
                onClick={() => setConfirmAbort(false)}
                className="px-2.5 py-1 border border-rule bg-paper text-ink"
              >
                Keep going
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="w-full h-1 bg-parchment overflow-hidden">
        <div
          className="h-full bg-blueprint transition-all duration-200"
          style={{
            width: `${((currentIndex + (itemSubmitted ? 1 : 0)) / battery.length) * 100}%`,
          }}
        />
      </div>

      {problem.domain === 'mental_whiteboard' ? (
        <MentalWhiteboardStage
          key={problem.id}
          problem={problem}
          mode="benchmark"
          untimed={timingMode === 'untimed'}
          submitted={itemSubmitted}
          forceSubmitSignal={forceSubmitSignal}
          onReadyForResponse={handleCanvasReady}
          onSubmit={handleCanvasSubmit}
        />
      ) : problem.domain === 'blind_grid' ? (
        <BlindGridStage
          key={problem.id}
          problem={problem}
          mode="benchmark"
          untimed={timingMode === 'untimed'}
          submitted={itemSubmitted}
          forceSubmitSignal={forceSubmitSignal}
          onReadyForResponse={handleCanvasReady}
          onSubmit={handleCanvasSubmit}
        />
      ) : (
        <SpatialChoiceStage
          key={problem.id}
          problem={problem}
          mode="benchmark"
          selectedIndex={selectedChoice}
          submitted={itemSubmitted}
          onSelectCandidate={handleSelectChoice}
        />
      )}

      {itemSubmitted && (
        <div className="flex items-center justify-end gap-2 text-xs text-blueprint">
          <CheckCircle2 className="w-4 h-4" />
          <span>Saved — loading next puzzle</span>
        </div>
      )}
    </div>
  );
};
