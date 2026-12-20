import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import {
  AdaptiveDomainState,
  DifficultyTier,
  DomainId,
  SpatialProblem,
  TrialRecord,
} from '../../types/spatial';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { generateProblem } from '../../engine/generators';
import { formatDuration, formatMs } from '../../engine/psychometrics';
import { SpatialChoiceStage } from './SpatialChoiceStage';
import {
  BlindGridStage,
  CanvasSubmissionResult,
  MentalWhiteboardStage,
} from './MentalCanvasStages';

interface PracticeDrillRunnerProps {
  initialDomain: DomainId;
  adaptiveState: Record<DomainId, AdaptiveDomainState>;
  onRecordTrial: (trial: TrialRecord, isAdaptive: boolean) => void;
  onBack: () => void;
}

type DifficultySetting = 'adaptive' | DifficultyTier;
type TimingMode = 'untimed' | 'timed';

export const PracticeDrillRunner: React.FC<PracticeDrillRunnerProps> = ({
  initialDomain,
  adaptiveState,
  onRecordTrial,
  onBack,
}) => {
  const [domain, setDomain] = useState<DomainId>(initialDomain);
  const [difficultySetting, setDifficultySetting] =
    useState<DifficultySetting>('adaptive');
  const [timingMode, setTimingMode] = useState<TimingMode>('untimed');

  const activeTier: DifficultyTier =
    difficultySetting === 'adaptive'
      ? adaptiveState[domain].currentTier
      : difficultySetting;

  const [problem, setProblem] = useState<SpatialProblem>(() =>
    generateProblem(initialDomain, adaptiveState[initialDomain].currentTier),
  );
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [forceSubmitSignal, setForceSubmitSignal] = useState(0);
  const [remainingSec, setRemainingSec] = useState<number>(
    () => DOMAINS[initialDomain].timeLimitSec[adaptiveState[initialDomain].currentTier],
  );
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    timedOut: boolean;
    summary: string;
    rtMs: number;
  } | null>(null);
  const [sessionStats, setSessionStats] = useState({ count: 0, correct: 0 });

  const responseStartRef = useRef<number>(performance.now());
  const timerPausedRef = useRef<boolean>(
    initialDomain === 'mental_whiteboard' || initialDomain === 'blind_grid',
  );

  const loadNewProblem = useCallback(
    (targetDomain: DomainId, targetTier: DifficultyTier) => {
      const next = generateProblem(targetDomain, targetTier);
      setProblem(next);
      setSelectedChoice(null);
      setSubmitted(false);
      setForceSubmitSignal(0);
      setFeedback(null);
      setRemainingSec(DOMAINS[targetDomain].timeLimitSec[targetTier]);
      timerPausedRef.current =
        targetDomain === 'mental_whiteboard' || targetDomain === 'blind_grid';
      responseStartRef.current = performance.now();
    },
    [],
  );

  const handleDomainSwitch = (nextDomain: DomainId) => {
    setDomain(nextDomain);
    const tier =
      difficultySetting === 'adaptive'
        ? adaptiveState[nextDomain].currentTier
        : difficultySetting;
    loadNewProblem(nextDomain, tier);
  };

  const handleDifficultySwitch = (next: DifficultySetting) => {
    setDifficultySetting(next);
    const tier = next === 'adaptive' ? adaptiveState[domain].currentTier : next;
    loadNewProblem(domain, tier);
  };

  const handleTimingSwitch = (next: TimingMode) => {
    if (next === timingMode) return;
    setTimingMode(next);
    loadNewProblem(domain, activeTier);
  };

  const finalizePracticeOutcome = useCallback(
    (outcome: {
      correct: boolean;
      partialScore: number;
      timedOut?: boolean;
      summary: string;
    }) => {
      if (submitted) return;
      setSubmitted(true);

      const timedOut = outcome.timedOut ?? false;
      const timeLimitMs = DOMAINS[problem.domain].timeLimitSec[problem.tier] * 1000;
      const rtMs = timedOut
        ? timeLimitMs
        : Math.max(200, Math.round(performance.now() - responseStartRef.current));

      const trial: TrialRecord = {
        id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        domain: problem.domain,
        tier: problem.tier,
        correct: outcome.correct,
        partialScore: outcome.partialScore,
        reactionTimeMs: rtMs,
        timeLimitMs,
        timedOut,
        angularDisparityDeg:
          problem.domain === 'mental_rotation'
            ? problem.angularDisparityDeg
            : undefined,
        timestamp: new Date().toISOString(),
      };

      onRecordTrial(trial, difficultySetting === 'adaptive');
      setFeedback({
        correct: outcome.correct,
        timedOut,
        summary: outcome.summary,
        rtMs,
      });
      setSessionStats((prev) => ({
        count: prev.count + 1,
        correct: prev.correct + (outcome.correct ? 1 : 0),
      }));
    },
    [submitted, problem, difficultySetting, onRecordTrial],
  );

  // Countdown timer when Timed mode is active
  useEffect(() => {
    if (timingMode !== 'timed' || submitted) return;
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
            const optionLetter = ['A', 'B', 'C', 'D'][problem.correctIndex];
            finalizePracticeOutcome({
              correct: false,
              partialScore: 0,
              timedOut: true,
              summary: `Time ran out. The answer was Option ${optionLetter}.`,
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [timingMode, submitted, problem, finalizePracticeOutcome]);

  const handleSelectChoice = useCallback(
    (idx: number) => {
      if (
        submitted ||
        problem.domain === 'mental_whiteboard' ||
        problem.domain === 'blind_grid'
      ) {
        return;
      }
      setSelectedChoice(idx);
      const correct = idx === problem.correctIndex;
      const optionLetter = ['A', 'B', 'C', 'D'][problem.correctIndex];
      finalizePracticeOutcome({
        correct,
        partialScore: correct ? 1 : 0,
        summary: correct
          ? `Option ${optionLetter} is right. You can inspect or animate the solution on the left.`
          : `The right answer was Option ${optionLetter}. Use the solution controls on the left to check why.`,
      });
    },
    [submitted, problem, finalizePracticeOutcome],
  );

  const handleCanvasReady = useCallback(() => {
    timerPausedRef.current = false;
    responseStartRef.current = performance.now();
  }, []);

  const handleCanvasSubmit = useCallback(
    (res: CanvasSubmissionResult) => {
      finalizePracticeOutcome({
        correct: res.correct,
        partialScore: res.partialScore,
        timedOut: timingMode === 'timed' && remainingSec <= 0,
        summary: res.summaryText,
      });
    },
    [finalizePracticeOutcome, timingMode, remainingSec],
  );

  // Enter key advances to next puzzle after answering
  useEffect(() => {
    if (!submitted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const nextTier =
          difficultySetting === 'adaptive'
            ? adaptiveState[domain].currentTier
            : difficultySetting;
        loadNewProblem(domain, nextTier);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [submitted, difficultySetting, adaptiveState, domain, loadNewProblem]);

  const meta = DOMAINS[domain];
  const isUrgent =
    timingMode === 'timed' &&
    remainingSec <= 8 &&
    !timerPausedRef.current &&
    !submitted;

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-5">
      <div className="border border-rule bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All puzzles
            </button>
            <span className="text-rule-strong">/</span>
            <h1 className="text-base font-semibold text-ink">{meta.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums text-ink-muted">
            {timingMode === 'timed' && (
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                  isUrgent ? 'text-crimson' : 'text-ink'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(remainingSec)}
              </span>
            )}
            <span>
              Session: {sessionStats.correct}/{sessionStats.count}
            </span>
            <span>·</span>
            <span>Level {activeTier}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-rule">
          <div className="flex flex-wrap items-center gap-1 bg-paper p-1 border border-rule">
            {DOMAIN_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleDomainSwitch(id)}
                className={`px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap ${
                  domain === id
                    ? 'bg-white text-ink font-medium border border-rule'
                    : 'text-ink-muted hover:text-ink border border-transparent'
                }`}
              >
                {DOMAINS[id].shortTitle}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Untimed vs Timed toggle */}
            <div className="flex items-center gap-1 bg-paper p-1 border border-rule">
              {(['untimed', 'timed'] as TimingMode[]).map((modeOpt) => (
                <button
                  key={modeOpt}
                  type="button"
                  onClick={() => handleTimingSwitch(modeOpt)}
                  className={`px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap ${
                    timingMode === modeOpt
                      ? 'bg-ink text-white font-medium'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {modeOpt === 'untimed' ? 'Untimed' : 'Timed'}
                </button>
              ))}
            </div>

            {/* Difficulty selector */}
            <div className="flex items-center gap-1 bg-paper p-1 border border-rule">
              {(['adaptive', 1, 2, 3, 4] as DifficultySetting[]).map((opt) => (
                <button
                  key={String(opt)}
                  type="button"
                  onClick={() => handleDifficultySwitch(opt)}
                  className={`px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap ${
                    difficultySetting === opt
                      ? 'bg-blueprint text-white font-medium'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt === 'adaptive' ? 'Auto' : `Level ${opt}`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {submitted && feedback && (
        <div
          className={`border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            feedback.correct
              ? 'border-verified bg-verified-soft'
              : 'border-crimson bg-crimson-soft'
          }`}
        >
          <div className="flex items-start gap-3">
            {feedback.correct ? (
              <CheckCircle2 className="w-5 h-5 text-verified shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-crimson shrink-0 mt-0.5" />
            )}
            <div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span
                  className={`text-sm font-semibold ${
                    feedback.correct ? 'text-verified' : 'text-crimson'
                  }`}
                >
                  {feedback.correct
                    ? 'Correct'
                    : feedback.timedOut
                      ? 'Time up'
                      : 'Not quite'}
                </span>
                <span className="text-xs text-ink-muted tabular-nums">
                  {formatMs(feedback.rtMs)}
                </span>
              </div>
              <p className="text-sm text-ink mt-0.5">{feedback.summary}</p>
              <p className="text-xs text-ink-muted mt-1">
                Tip: {meta.tip}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const nextTier =
                difficultySetting === 'adaptive'
                  ? adaptiveState[domain].currentTier
                  : difficultySetting;
              loadNewProblem(domain, nextTier);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-ink text-white hover:bg-ink/90 transition-colors shrink-0 whitespace-nowrap"
          >
            Next puzzle
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {problem.domain === 'mental_whiteboard' ? (
        <MentalWhiteboardStage
          key={`${problem.id}_${timingMode}`}
          problem={problem}
          mode="practice"
          untimed={timingMode === 'untimed'}
          submitted={submitted}
          forceSubmitSignal={forceSubmitSignal}
          onReadyForResponse={handleCanvasReady}
          onSubmit={handleCanvasSubmit}
        />
      ) : problem.domain === 'blind_grid' ? (
        <BlindGridStage
          key={`${problem.id}_${timingMode}`}
          problem={problem}
          mode="practice"
          untimed={timingMode === 'untimed'}
          submitted={submitted}
          forceSubmitSignal={forceSubmitSignal}
          onReadyForResponse={handleCanvasReady}
          onSubmit={handleCanvasSubmit}
        />
      ) : (
        <SpatialChoiceStage
          key={problem.id}
          problem={problem}
          mode="practice"
          selectedIndex={selectedChoice}
          submitted={submitted}
          onSelectCandidate={handleSelectChoice}
        />
      )}
    </div>
  );
};
