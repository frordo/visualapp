import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle, ArrowLeft } from 'lucide-react';
import {
  AdaptiveDomainState,
  DifficultyTier,
  DomainId,
  SpatialProblem,
  TrialRecord,
} from '../../types/spatial';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { generateProblem } from '../../engine/generators';
import { formatMs } from '../../engine/psychometrics';
import { SpatialChoiceStage } from './SpatialChoiceStage';
import {
  BlindGridStage,
  CanvasSubmissionResult,
  MentalWhiteboardStage,
} from './MentalCanvasStages';
import { VividnessSelector } from './VividnessSelector';

interface PracticeDrillRunnerProps {
  initialDomain: DomainId;
  adaptiveState: Record<DomainId, AdaptiveDomainState>;
  collectVividness: boolean;
  onRecordTrial: (trial: TrialRecord, isAdaptive: boolean) => void;
  onBack: () => void;
}

type DifficultySetting = 'adaptive' | DifficultyTier;

export const PracticeDrillRunner: React.FC<PracticeDrillRunnerProps> = ({
  initialDomain,
  adaptiveState,
  collectVividness,
  onRecordTrial,
  onBack,
}) => {
  const [domain, setDomain] = useState<DomainId>(initialDomain);
  const [difficultySetting, setDifficultySetting] =
    useState<DifficultySetting>('adaptive');
  const activeTier: DifficultyTier =
    difficultySetting === 'adaptive'
      ? adaptiveState[domain].currentTier
      : difficultySetting;

  const [problem, setProblem] = useState<SpatialProblem>(() =>
    generateProblem(initialDomain, adaptiveState[initialDomain].currentTier),
  );
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [vividness, setVividness] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    summary: string;
    rtMs: number;
  } | null>(null);
  const [sessionStats, setSessionStats] = useState({ count: 0, correct: 0 });

  const responseStartRef = useRef<number>(performance.now());

  const loadNewProblem = useCallback(
    (targetDomain: DomainId, targetTier: DifficultyTier) => {
      setProblem(generateProblem(targetDomain, targetTier));
      setSelectedChoice(null);
      setVividness(null);
      setSubmitted(false);
      setFeedback(null);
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

  const finalizePracticeOutcome = useCallback(
    (outcome: {
      correct: boolean;
      partialScore: number;
      summary: string;
    }) => {
      if (submitted) return;
      setSubmitted(true);

      const rtMs = Math.max(
        200,
        Math.round(performance.now() - responseStartRef.current),
      );
      const timeLimitMs = DOMAINS[problem.domain].timeLimitSec[problem.tier] * 1000;

      const trial: TrialRecord = {
        id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        domain: problem.domain,
        tier: problem.tier,
        correct: outcome.correct,
        partialScore: outcome.partialScore,
        reactionTimeMs: rtMs,
        timeLimitMs,
        timedOut: false,
        angularDisparityDeg:
          problem.domain === 'mental_rotation'
            ? problem.angularDisparityDeg
            : undefined,
        vividnessRating:
          collectVividness && vividness !== null ? vividness : undefined,
        timestamp: new Date().toISOString(),
      };

      onRecordTrial(trial, difficultySetting === 'adaptive');
      setFeedback({
        correct: outcome.correct,
        summary: outcome.summary,
        rtMs,
      });
      setSessionStats((prev) => ({
        count: prev.count + 1,
        correct: prev.correct + (outcome.correct ? 1 : 0),
      }));
    },
    [
      submitted,
      problem,
      collectVividness,
      vividness,
      difficultySetting,
      onRecordTrial,
    ],
  );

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
          ? `Exact match confirmed (Option ${optionLetter}). Explore the interactive 3D proof below to reinforce the transform.`
          : `Correct answer was Option ${optionLetter}. Use the interactive 3D proof on the left to calibrate your mental transform.`,
      });
    },
    [submitted, problem, finalizePracticeOutcome],
  );

  const handleCanvasReady = useCallback(() => {
    responseStartRef.current = performance.now();
  }, []);

  const handleCanvasSubmit = useCallback(
    (res: CanvasSubmissionResult) => {
      finalizePracticeOutcome({
        correct: res.correct,
        partialScore: res.partialScore,
        summary: res.summaryText,
      });
    },
    [finalizePracticeOutcome],
  );

  // Enter key advances to next trial after verification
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

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-5">
      {/* Top Drill Calibration Toolbar */}
      <div className="border border-rule bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Drills
            </button>
            <span className="text-rule-strong">/</span>
            <h1 className="text-base font-bold text-ink">{meta.title}</h1>
            <span className="hidden sm:inline text-xs font-mono text-ink-muted">
              · {meta.uttalCategory}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-ink-muted">
            <span>
              Session: <strong className="text-ink">{sessionStats.correct}/{sessionStats.count}</strong>
            </span>
            <span>·</span>
            <span>
              Active Tier: <strong className="text-ink">Tier {activeTier}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-rule">
          {/* Domain Switcher */}
          <div className="flex flex-wrap items-center gap-1 bg-paper p-1 border border-rule">
            {DOMAIN_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleDomainSwitch(id)}
                className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  domain === id
                    ? 'bg-white text-ink shadow-xs border border-rule'
                    : 'text-ink-muted hover:text-ink border border-transparent'
                }`}
              >
                {DOMAINS[id].shortTitle}
              </button>
            ))}
          </div>

          {/* Difficulty Tier Selector */}
          <div className="flex items-center gap-1 bg-paper p-1 border border-rule">
            {(['adaptive', 1, 2, 3] as DifficultySetting[]).map((opt) => (
              <button
                key={String(opt)}
                type="button"
                onClick={() => handleDifficultySwitch(opt)}
                className={`px-2.5 py-1.5 text-xs font-mono transition-colors whitespace-nowrap ${
                  difficultySetting === opt
                    ? 'bg-blueprint text-white font-medium'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt === 'adaptive' ? 'Adaptive' : `Tier ${opt}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Optional Vividness Calibration */}
      {collectVividness && !submitted && (
        <VividnessSelector value={vividness} onChange={setVividness} />
      )}

      {/* Post-Trial Feedback Banner (Dual-Coded + Next Action) */}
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
                  className={`text-sm font-bold ${
                    feedback.correct ? 'text-verified' : 'text-crimson'
                  }`}
                >
                  {feedback.correct ? 'Verified Correct' : 'Calibration Opportunity'}
                </span>
                <span className="text-xs font-mono text-ink-muted tabular-nums">
                  Latency: {formatMs(feedback.rtMs)}
                </span>
              </div>
              <p className="text-sm text-ink mt-0.5">{feedback.summary}</p>
              <p className="text-xs text-ink-muted mt-1">
                Technique note: {meta.protocolNote}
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-ink text-white hover:bg-ink/90 transition-colors shrink-0 whitespace-nowrap"
          >
            Next Trial
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active Stimulus & Proof Stage */}
      {problem.domain === 'mental_whiteboard' ? (
        <MentalWhiteboardStage
          key={problem.id}
          problem={problem}
          mode="practice"
          submitted={submitted}
          forceSubmitSignal={0}
          onReadyForResponse={handleCanvasReady}
          onSubmit={handleCanvasSubmit}
        />
      ) : problem.domain === 'blind_grid' ? (
        <BlindGridStage
          key={problem.id}
          problem={problem}
          mode="practice"
          submitted={submitted}
          forceSubmitSignal={0}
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
