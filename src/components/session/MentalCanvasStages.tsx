import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Check, Eye, ArrowRight } from 'lucide-react';
import {
  BlindGridProblem,
  CardinalHeading,
  MentalWhiteboardProblem,
} from '../../types/spatial';

export interface CanvasSubmissionResult {
  correct: boolean;
  partialScore: number; // 0..1
  summaryText: string;
}

// =========================================================================
// 1. Grid Memory & Transform
// =========================================================================
interface MentalWhiteboardStageProps {
  problem: MentalWhiteboardProblem;
  mode: 'benchmark' | 'practice';
  untimed?: boolean;
  submitted: boolean;
  forceSubmitSignal: number;
  onReadyForResponse: () => void;
  onSubmit: (result: CanvasSubmissionResult) => void;
}

export const MentalWhiteboardStage: React.FC<MentalWhiteboardStageProps> = ({
  problem,
  mode,
  untimed = false,
  submitted,
  forceSubmitSignal,
  onReadyForResponse,
  onSubmit,
}) => {
  const [phase, setPhase] = useState<'inspect' | 'hold' | 'reconstruct'>('inspect');
  const [phaseProgress, setPhaseProgress] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [showOriginalOverlay, setShowOriginalOverlay] = useState(false);

  const sourceSet = useMemo(
    () => new Set(problem.sourceCells.map(([r, c]) => `${r},${c}`)),
    [problem],
  );
  const targetSet = useMemo(
    () => new Set(problem.targetCells.map(([r, c]) => `${r},${c}`)),
    [problem],
  );

  // Reset on new problem or timing mode change
  useEffect(() => {
    setPhase('inspect');
    setPhaseProgress(0);
    setSelected(new Set());
    setShowOriginalOverlay(false);

    if (untimed) {
      return;
    }

    const start = performance.now();
    let raf = 0;
    let notifiedReady = false;

    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed < problem.inspectDurationMs) {
        setPhase('inspect');
        setPhaseProgress(Math.min(1, elapsed / problem.inspectDurationMs));
        raf = requestAnimationFrame(tick);
      } else if (elapsed < problem.inspectDurationMs + problem.holdDurationMs) {
        setPhase('hold');
        const holdElapsed = elapsed - problem.inspectDurationMs;
        setPhaseProgress(Math.min(1, holdElapsed / problem.holdDurationMs));
        raf = requestAnimationFrame(tick);
      } else {
        setPhase('reconstruct');
        setPhaseProgress(1);
        if (!notifiedReady) {
          notifiedReady = true;
          onReadyForResponse();
        }
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [problem.id, untimed]);

  // Handle timeout submission from parent
  useEffect(() => {
    if (forceSubmitSignal > 0 && !submitted) {
      handleFinalize();
    }
  }, [forceSubmitSignal]);

  const handleUntimedStartDraw = () => {
    setPhase('reconstruct');
    setPhaseProgress(1);
    onReadyForResponse();
  };

  const toggleCell = (r: number, c: number) => {
    if (phase !== 'reconstruct' || submitted) return;
    const key = `${r},${c}`;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const evaluateReconstruction = (): CanvasSubmissionResult => {
    let intersection = 0;
    for (const k of selected) {
      if (targetSet.has(k)) intersection++;
    }
    const union = new Set([...selected, ...targetSet]).size;
    const iou = union > 0 ? intersection / union : 0;
    const exact = intersection === targetSet.size && selected.size === targetSet.size;
    const passed = iou >= 0.85;
    return {
      correct: passed,
      partialScore: Number(iou.toFixed(3)),
      summaryText: exact
        ? `Matched all ${intersection} of ${targetSet.size} squares.`
        : `Matched ${intersection} of ${targetSet.size} squares (${Math.round(iou * 100)}% overlap).`,
    };
  };

  const handleFinalize = () => {
    if (submitted) return;
    onSubmit(evaluateReconstruction());
  };

  const n = problem.gridSize;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 border border-rule bg-white p-5">
        <div className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-rule">
          <div className="text-xs text-ink-muted">
            {phase === 'inspect' &&
              (untimed ? 'Step 1 of 2 · Study the pattern' : 'Step 1 of 3 · Study the pattern')}
            {phase === 'hold' && 'Step 2 of 3 · Hold the pattern in mind'}
            {phase === 'reconstruct' &&
              (submitted
                ? 'Result overlay'
                : untimed
                  ? 'Step 2 of 2 · Click the answer squares'
                  : 'Step 3 of 3 · Click the answer squares')}
          </div>
          <div className="text-xs tabular-nums text-ink">
            {phase === 'reconstruct'
              ? `${selected.size} of ${problem.targetCells.length} selected`
              : untimed
                ? 'No timer'
                : `${Math.round((1 - phaseProgress) * 100)}% left`}
          </div>
        </div>

        {!untimed && phase !== 'reconstruct' && (
          <div className="w-full h-1 bg-parchment mb-5 overflow-hidden">
            <div
              className={`h-full transition-none ${
                phase === 'inspect' ? 'bg-blueprint' : 'bg-amber-lab'
              }`}
              style={{ width: `${Math.round(phaseProgress * 100)}%` }}
            />
          </div>
        )}

        <div className="w-full min-h-[300px] sm:min-h-[340px] flex flex-col items-center justify-center drafting-grid border border-rule p-5">
          {phase === 'hold' ? (
            <div className="text-center max-w-sm py-8">
              <div className="w-10 h-10 mx-auto mb-4 relative">
                <div className="absolute inset-x-0 top-1/2 h-px bg-ink-muted" />
                <div className="absolute inset-y-0 left-1/2 w-px bg-ink-muted" />
              </div>
              <p className="text-sm font-medium text-ink mb-1.5">
                {problem.transformLabel}
              </p>
              <p className="text-xs text-ink-muted">
                Keep the shape in mind until the grid appears.
              </p>
            </div>
          ) : (
            <div
              className="grid gap-1.5 bg-rule p-1.5"
              style={{
                gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
                width: 'min(100%, 300px)',
              }}
            >
              {Array.from({ length: n }).map((_, r) =>
                Array.from({ length: n }).map((__, c) => {
                  const key = `${r},${c}`;
                  const isSource = sourceSet.has(key);
                  const isTarget = targetSet.has(key);
                  const isSelected = selected.has(key);

                  let cellClasses = 'bg-white';
                  let cellContent: React.ReactNode = null;

                  if (phase === 'inspect') {
                    if (isSource) cellClasses = 'bg-blueprint';
                  } else if (!submitted) {
                    cellClasses = isSelected
                      ? 'bg-blueprint hover:bg-blueprint-dark cursor-pointer'
                      : 'bg-white hover:bg-blueprint-soft cursor-pointer';
                  } else if (showOriginalOverlay) {
                    cellClasses = isSource ? 'bg-ink/85' : 'bg-white';
                  } else {
                    if (isTarget && isSelected) {
                      cellClasses = 'bg-verified text-white';
                      cellContent = <Check className="w-4 h-4" />;
                    } else if (isTarget && !isSelected) {
                      cellClasses =
                        'bg-amber-soft ring-2 ring-inset ring-amber-lab text-amber-lab';
                      cellContent = <span className="text-[11px]">Miss</span>;
                    } else if (!isTarget && isSelected) {
                      cellClasses =
                        'bg-crimson-soft ring-2 ring-inset ring-crimson text-crimson';
                      cellContent = <span className="text-xs">×</span>;
                    }
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={phase !== 'reconstruct' || submitted}
                      onClick={() => toggleCell(r, c)}
                      aria-label={`Row ${r + 1} Column ${c + 1}`}
                      className={`aspect-square flex items-center justify-center transition-colors ${cellClasses}`}
                    >
                      {cellContent}
                    </button>
                  );
                }),
              )}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="border border-rule bg-white p-5">
          <p className="text-xs text-ink-muted mb-1">Task</p>
          <p className="text-base font-semibold text-ink mb-2">
            {problem.transformLabel}
          </p>
          <p className="text-sm text-ink-muted leading-relaxed">
            {problem.prompt}
          </p>
        </div>

        {untimed && phase === 'inspect' && !submitted && (
          <div className="border border-rule bg-white p-5 space-y-3">
            <p className="text-xs text-ink-muted leading-relaxed">
              Take as long as you need to study the blue squares. When you are ready, hide the pattern and draw the result.
            </p>
            <button
              type="button"
              onClick={handleUntimedStartDraw}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
            >
              Hide pattern and draw
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {phase === 'reconstruct' && !submitted && (
          <div className="border border-rule bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear grid
              </button>
              <button
                type="button"
                onClick={handleFinalize}
                disabled={selected.size === 0}
                className="px-5 py-2.5 text-sm font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                Check answer
              </button>
            </div>
            <p className="text-xs text-ink-muted">
              Click squares on the {n}×{n} grid. There are{' '}
              <span className="tabular-nums text-ink">{problem.targetCells.length}</span>{' '}
              squares in the answer.
            </p>
          </div>
        )}

        {submitted && mode === 'practice' && (
          <div className="border border-rule bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 bg-verified inline-block" />
                Matched
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 bg-amber-soft border border-amber-lab inline-block" />
                Missed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 bg-crimson-soft border border-crimson inline-block" />
                Extra
              </span>
            </div>
            {problem.transform !== 'identity' && (
              <button
                type="button"
                onClick={() => setShowOriginalOverlay((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                {showOriginalOverlay
                  ? 'Show answer pattern'
                  : 'Show starting pattern'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// 2. Hidden Grid Path
// =========================================================================
interface BlindGridStageProps {
  problem: BlindGridProblem;
  mode: 'benchmark' | 'practice';
  untimed?: boolean;
  submitted: boolean;
  forceSubmitSignal: number;
  onReadyForResponse: () => void;
  onSubmit: (result: CanvasSubmissionResult) => void;
}

const HEADING_ROTATION_DEG: Record<CardinalHeading, number> = {
  0: 0,
  1: 90,
  2: 180,
  3: 270,
};

export const BlindGridStage: React.FC<BlindGridStageProps> = ({
  problem,
  mode,
  untimed = false,
  submitted,
  forceSubmitSignal,
  onReadyForResponse,
  onSubmit,
}) => {
  const [phase, setPhase] = useState<'inspect' | 'stepping' | 'respond'>('inspect');
  const [activeStepIdx, setActiveStepIdx] = useState(-1);
  const [pickedCell, setPickedCell] = useState<[number, number] | null>(null);

  const landmarkSet = useMemo(
    () => new Set(problem.landmarks.map(([r, c]) => `${r},${c}`)),
    [problem],
  );

  useEffect(() => {
    setPhase('inspect');
    setActiveStepIdx(-1);
    setPickedCell(null);

    if (untimed) {
      return;
    }

    const timers: number[] = [];
    let t = problem.inspectDurationMs;

    problem.steps.forEach((_, idx) => {
      timers.push(
        window.setTimeout(() => {
          setPhase('stepping');
          setActiveStepIdx(idx);
        }, t),
      );
      t += problem.stepIntervalMs;
    });

    timers.push(
      window.setTimeout(() => {
        setPhase('respond');
        setActiveStepIdx(problem.steps.length);
        onReadyForResponse();
      }, t),
    );

    return () => {
      for (const id of timers) clearTimeout(id);
    };
  }, [problem.id, untimed]);

  // Allow keyboard stepping in untimed mode
  useEffect(() => {
    if (!untimed || submitted) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === ' ' || e.key === 'ArrowRight') {
        if (phase === 'inspect') {
          e.preventDefault();
          setPhase('stepping');
          setActiveStepIdx(0);
        } else if (phase === 'stepping') {
          e.preventDefault();
          if (activeStepIdx + 1 < problem.steps.length) {
            setActiveStepIdx((i) => i + 1);
          } else {
            setPhase('respond');
            setActiveStepIdx(problem.steps.length);
            onReadyForResponse();
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [untimed, submitted, phase, activeStepIdx, problem.steps.length, onReadyForResponse]);

  useEffect(() => {
    if (forceSubmitSignal > 0 && !submitted) {
      finalizePick(pickedCell);
    }
  }, [forceSubmitSignal]);

  const handleUntimedAdvance = () => {
    if (phase === 'inspect') {
      setPhase('stepping');
      setActiveStepIdx(0);
    } else if (phase === 'stepping') {
      if (activeStepIdx + 1 < problem.steps.length) {
        setActiveStepIdx((i) => i + 1);
      } else {
        setPhase('respond');
        setActiveStepIdx(problem.steps.length);
        onReadyForResponse();
      }
    }
  };

  const n = problem.gridSize;
  const colLetters = 'ABCDEFGH'.slice(0, n).split('');

  const finalizePick = (cell: [number, number] | null) => {
    if (submitted) return;
    const targetLabel = `${colLetters[problem.targetPos[1]]}${problem.targetPos[0] + 1}`;
    if (!cell) {
      onSubmit({
        correct: false,
        partialScore: 0,
        summaryText: `No square selected. The ending square was ${targetLabel}.`,
      });
      return;
    }
    const dist =
      Math.abs(cell[0] - problem.targetPos[0]) +
      Math.abs(cell[1] - problem.targetPos[1]);
    const pickedLabel = `${colLetters[cell[1]]}${cell[0] + 1}`;
    const correct = dist === 0;
    onSubmit({
      correct,
      partialScore: correct ? 1 : 0,
      summaryText: correct
        ? `Landed on the right square (${pickedLabel}).`
        : `Clicked ${pickedLabel}, which is ${dist} ${dist === 1 ? 'square' : 'squares'} away from ${targetLabel}.`,
    });
  };

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'respond' || submitted) return;
    const coord: [number, number] = [r, c];
    setPickedCell(coord);
    finalizePick(coord);
  };

  const cellCenterPct = (pos: [number, number]) => ({
    x: ((pos[1] + 0.5) / n) * 100,
    y: ((pos[0] + 0.5) / n) * 100,
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 border border-rule bg-white p-5">
        <div className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-rule">
          <div className="text-xs text-ink-muted">
            {phase === 'inspect' && 'Step 1 of 3 · Note the starting square'}
            {phase === 'stepping' &&
              `Step 2 of 3 · Follow the moves (${activeStepIdx + 1} of ${problem.steps.length})`}
            {phase === 'respond' &&
              (submitted
                ? 'Full path'
                : 'Step 3 of 3 · Click the ending square')}
          </div>
          <div className="text-xs text-ink">
            {problem.egocentric ? 'Left & right turns' : 'Compass directions'}
          </div>
        </div>

        <div className="w-full min-h-[310px] sm:min-h-[350px] flex items-center justify-center drafting-grid border border-rule p-4">
          {phase === 'stepping' ? (
            <div className="w-full max-w-md text-center py-10 px-6 border border-rule bg-white space-y-4">
              <div className="text-xs text-ink-muted tabular-nums">
                Move {activeStepIdx + 1} of {problem.steps.length}
              </div>
              <div className="text-2xl font-semibold text-ink tracking-tight">
                {problem.steps[activeStepIdx]?.instruction}
              </div>
              {untimed ? (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleUntimedAdvance}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors"
                  >
                    {activeStepIdx + 1 < problem.steps.length
                      ? 'Next move'
                      : 'Show grid to answer'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-xs text-ink-muted mt-2">
                    Or press Space / Right arrow
                  </p>
                </div>
              ) : (
                <div className="text-xs text-ink-muted">
                  Picture the new position on the {n}×{n} grid.
                </div>
              )}
            </div>
          ) : (
            <div className="w-full max-w-[330px]">
              <div
                className="grid mb-1 pl-6"
                style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
              >
                {colLetters.map((ch) => (
                  <div
                    key={ch}
                    className="text-center text-xs text-ink-muted"
                  >
                    {ch}
                  </div>
                ))}
              </div>

              <div className="flex items-stretch">
                <div
                  className="grid pr-2 w-6 shrink-0"
                  style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: n }).map((_, r) => (
                    <div
                      key={r}
                      className="flex items-center justify-end text-xs text-ink-muted tabular-nums"
                    >
                      {r + 1}
                    </div>
                  ))}
                </div>

                <div className="relative flex-1">
                  <div
                    className="grid gap-1 bg-rule p-1"
                    style={{
                      gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: n }).map((_, r) =>
                      Array.from({ length: n }).map((__, c) => {
                        const isStart =
                          r === problem.startPos[0] && c === problem.startPos[1];
                        const isTarget =
                          r === problem.targetPos[0] && c === problem.targetPos[1];
                        const isPicked =
                          pickedCell !== null &&
                          r === pickedCell[0] &&
                          c === pickedCell[1];
                        const isLandmark = landmarkSet.has(`${r},${c}`);

                        let bg = 'bg-white';
                        if (isLandmark) bg = 'bg-parchment';
                        if (phase === 'respond' && !submitted && !isLandmark) {
                          bg = 'bg-white hover:bg-blueprint-soft cursor-pointer';
                        }
                        if (submitted) {
                          if (isTarget && isPicked) bg = 'bg-verified text-white';
                          else if (isTarget)
                            bg = 'bg-verified-soft ring-2 ring-inset ring-verified text-verified';
                          else if (isPicked)
                            bg = 'bg-crimson-soft ring-2 ring-inset ring-crimson text-crimson';
                        }

                        return (
                          <button
                            key={`${r}_${c}`}
                            type="button"
                            disabled={phase !== 'respond' || submitted}
                            onClick={() => handleCellClick(r, c)}
                            aria-label={`Cell ${colLetters[c]}${r + 1}`}
                            className={`aspect-square relative flex items-center justify-center transition-colors ${bg}`}
                          >
                            {isLandmark && (
                              <span
                                className="w-2.5 h-2.5 rotate-45 bg-rule-strong block"
                                title="Reference marker"
                              />
                            )}
                            {isStart && (phase === 'inspect' || submitted) && (
                              <span
                                className="w-6 h-6 bg-blueprint text-white flex items-center justify-center"
                                style={{
                                  transform: `rotate(${HEADING_ROTATION_DEG[problem.startHeading]}deg)`,
                                }}
                              >
                                <svg
                                  viewBox="0 0 16 16"
                                  className="w-3.5 h-3.5"
                                  fill="currentColor"
                                >
                                  <path d="M8 2l4.5 9.5L8 9.2 3.5 11.5 8 2z" />
                                </svg>
                              </span>
                            )}
                            {submitted && isTarget && !isStart && (
                              <span className="text-[11px] font-medium">
                                End
                              </span>
                            )}
                            {submitted && isPicked && !isTarget && (
                              <span className="text-xs font-medium">×</span>
                            )}
                          </button>
                        );
                      }),
                    )}
                  </div>

                  {submitted && mode === 'practice' && (
                    <svg
                      viewBox="0 0 100 100"
                      className="pointer-events-none absolute inset-0 w-full h-full"
                    >
                      {problem.steps.map((st, idx) => {
                        const a = cellCenterPct(st.from);
                        const b = cellCenterPct(st.to);
                        return (
                          <g key={idx}>
                            <line
                              x1={a.x}
                              y1={a.y}
                              x2={b.x}
                              y2={b.y}
                              stroke="#1D4ED8"
                              strokeWidth="1.8"
                              strokeDasharray="2.5 1.8"
                            />
                            <circle cx={b.x} cy={b.y} r="2.2" fill="#1D4ED8" />
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="border border-rule bg-white p-5">
          <p className="text-xs text-ink-muted mb-1">Instructions</p>
          <p className="text-sm text-ink leading-relaxed mb-3">
            {problem.prompt}
          </p>
          <div className="text-xs text-ink-muted flex flex-wrap gap-x-3 gap-y-1">
            <span>{n}×{n} grid</span>
            <span>·</span>
            <span>{problem.steps.length} moves</span>
            <span>·</span>
            <span>Gray diamonds stay fixed</span>
          </div>
        </div>

        {untimed && phase === 'inspect' && !submitted && (
          <div className="border border-rule bg-white p-5 space-y-3">
            <p className="text-xs text-ink-muted leading-relaxed">
              Check the blue starting arrow and gray markers. Click below when you are ready to step through the moves one at a time.
            </p>
            <button
              type="button"
              onClick={handleUntimedAdvance}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
            >
              Start moves
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {submitted && mode === 'practice' && (
          <div className="border border-rule bg-white p-5">
            <p className="text-xs text-ink-muted mb-2.5">Move list</p>
            <ol className="space-y-1.5 text-xs text-ink tabular-nums">
              <li className="flex justify-between text-ink-muted">
                <span>Start</span>
                <span>
                  {colLetters[problem.startPos[1]]}
                  {problem.startPos[0] + 1}
                </span>
              </li>
              {problem.steps.map((s, idx) => (
                <li
                  key={idx}
                  className="flex justify-between border-t border-rule/60 pt-1.5"
                >
                  <span>
                    {idx + 1}. {s.instruction}
                  </span>
                  <span className="text-blueprint">
                    → {colLetters[s.to[1]]}
                    {s.to[0] + 1}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
};
