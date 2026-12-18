import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, ShieldAlert, CheckCircle2 } from 'lucide-react';
import {
  BenchmarkSession,
  SpatialProblem,
  TrialRecord,
} from '../../types/spatial';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { generateBenchmarkBattery } from '../../engine/generators';
import { buildBenchmarkSession, formatDuration } from '../../engine/psychometrics';
import { SpatialChoiceStage } from './SpatialChoiceStage';
import {
  BlindGridStage,
  CanvasSubmissionResult,
  MentalWhiteboardStage,
} from './MentalCanvasStages';
import { VividnessSelector } from './VividnessSelector';

interface BenchmarkRunnerProps {
  collectVividness: boolean;
  onToggleVividness: (enabled: boolean) => void;
  onComplete: (session: BenchmarkSession) => void;
  onCancel: () => void;
}

export const BenchmarkRunner: React.FC<BenchmarkRunnerProps> = ({
  collectVividness,
  onToggleVividness,
  onComplete,
  onCancel,
}) => {
  const [stage, setStage] = useState<'briefing' | 'running'>('briefing');
  const [battery, setBattery] = useState<SpatialProblem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [trials, setTrials] = useState<TrialRecord[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [vividness, setVividness] = useState<number | null>(null);
  const [itemSubmitted, setItemSubmitted] = useState(false);
  const [forceSubmitSignal, setForceSubmitSignal] = useState(0);
  const [confirmAbort, setConfirmAbort] = useState(false);

  const problem = battery[currentIndex];
  const sessionStartRef = useRef<number>(0);
  const responseStartRef = useRef<number>(0);
  const timerPausedRef = useRef<boolean>(false);
  const [remainingSec, setRemainingSec] = useState<number>(35);

  const startBattery = () => {
    const items = generateBenchmarkBattery();
    setBattery(items);
    setCurrentIndex(0);
    setTrials([]);
    setSelectedChoice(null);
    setVividness(null);
    setItemSubmitted(false);
    setForceSubmitSignal(0);
    setConfirmAbort(false);
    sessionStartRef.current = performance.now();
    setStage('running');
  };

  // Initialize per-item timer whenever currentIndex changes
  useEffect(() => {
    if (stage !== 'running' || !problem) return;
    const limitSec = DOMAINS[problem.domain].timeLimitSec[problem.tier];
    setRemainingSec(limitSec);
    setSelectedChoice(null);
    setVividness(null);
    setItemSubmitted(false);
    setForceSubmitSignal(0);

    // For Mental Whiteboard and Blind Grid, pause response clock until inspect/hold phase finishes
    const isPhased =
      problem.domain === 'mental_whiteboard' || problem.domain === 'blind_grid';
    timerPausedRef.current = isPhased;
    responseStartRef.current = performance.now();
  }, [stage, currentIndex, problem?.id]);

  // Countdown tick
  useEffect(() => {
    if (stage !== 'running' || !problem || itemSubmitted) return;
    const interval = window.setInterval(() => {
      if (timerPausedRef.current) return;
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          // Trigger timeout submission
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
  }, [stage, currentIndex, problem?.id, itemSubmitted]);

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
        : Math.min(timeLimitMs, rawRt);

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
        vividnessRating:
          collectVividness && vividness !== null ? vividness : undefined,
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
      collectVividness,
      vividness,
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
        timedOut: remainingSec <= 0,
      });
    },
    [commitTrial, remainingSec],
  );

  if (stage === 'briefing') {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
        <div className="border border-rule bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-rule pb-6">
            <p className="text-xs font-mono text-ink-muted">
              Standardized Assessment Protocol · 18 Calibrated Items
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink text-balance">
              Formal Spatial Reasoning &amp; Visualization Benchmark
            </h1>
            <p className="text-sm sm:text-base text-ink-muted max-w-2xl leading-relaxed">
              This timed battery evaluates all six spatial and mental imagery dimensions across Foundation, Standard, and Advanced tiers. No hints or mid-test solutions appear until completion so your longitudinal metrics remain psychometrically clean.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {DOMAIN_ORDER.map((id) => {
              const d = DOMAINS[id];
              return (
                <div key={id} className="border border-rule bg-paper p-4">
                  <div className="text-xs font-mono text-ink-muted mb-1">
                    {d.index} · {d.uttalCategory}
                  </div>
                  <div className="text-sm font-semibold text-ink mb-1">
                    {d.title}
                  </div>
                  <div className="text-xs text-ink-muted">
                    3 timed items · {d.timeLimitSec[1]}–{d.timeLimitSec[3]}s per item
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border border-rule bg-paper p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink">
                Metacognitive Vividness Rating (VVIQ Calibration)
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                Optional 1–5 visual clarity rating bar during each trial to plot your confidence-vs-accuracy calibration curve.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 text-xs font-mono text-ink shrink-0 cursor-pointer">
              <input
                type="checkbox"
                checked={collectVividness}
                onChange={(e) => onToggleVividness(e.target.checked)}
                className="w-4 h-4 accent-blueprint"
              />
              <span>{collectVividness ? 'Enabled' : 'Disabled'}</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="text-xs font-mono text-ink-muted">
              Estimated duration: 6–9 minutes · Keyboard keys 1–4 supported
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 text-sm font-medium border border-rule bg-white text-ink hover:bg-parchment transition-colors whitespace-nowrap"
              >
                Return to Lab
              </button>
              <button
                type="button"
                onClick={startBattery}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
              >
                Begin Timed Benchmark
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
  const isUrgent = remainingSec <= 8 && !timerPausedRef.current;

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-5">
      {/* Assessment Instrument Ribbon */}
      <div className="border border-rule bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
          <span className="font-semibold text-ink tabular-nums">
            Item {String(currentIndex + 1).padStart(2, '0')} / {battery.length}
          </span>
          <span className="text-rule-strong">·</span>
          <span className="text-ink font-medium">{domainMeta.title}</span>
          <span className="text-rule-strong">·</span>
          <span className="text-ink-muted">Tier {problem.tier}</span>
        </div>

        <div className="flex items-center gap-4">
          <div
            className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${
              isUrgent ? 'text-crimson' : 'text-ink'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatDuration(remainingSec)}</span>
          </div>

          {!confirmAbort ? (
            <button
              type="button"
              onClick={() => setConfirmAbort(true)}
              className="text-xs font-medium text-ink-muted hover:text-crimson transition-colors whitespace-nowrap"
            >
              Exit Test
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-crimson font-medium inline-flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                Discard run?
              </span>
              <button
                type="button"
                onClick={onCancel}
                className="px-2.5 py-1 bg-crimson text-white font-medium hover:opacity-90"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => setConfirmAbort(false)}
                className="px-2.5 py-1 border border-rule bg-paper text-ink"
              >
                Resume
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Progress Hairline */}
      <div className="w-full h-1 bg-parchment overflow-hidden">
        <div
          className="h-full bg-blueprint transition-all duration-200"
          style={{ width: `${((currentIndex + (itemSubmitted ? 1 : 0)) / battery.length) * 100}%` }}
        />
      </div>

      {/* Optional Vividness Pre-Rating Bar */}
      {collectVividness && (
        <VividnessSelector
          value={vividness}
          onChange={setVividness}
          disabled={itemSubmitted}
        />
      )}

      {/* Active Stimulus Module */}
      {problem.domain === 'mental_whiteboard' ? (
        <MentalWhiteboardStage
          key={problem.id}
          problem={problem}
          mode="benchmark"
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

      {/* Subtle transition acknowledgement */}
      {itemSubmitted && (
        <div className="flex items-center justify-end gap-2 text-xs font-mono text-blueprint">
          <CheckCircle2 className="w-4 h-4" />
          <span>Response recorded — advancing to next item</span>
        </div>
      )}
    </div>
  );
};
