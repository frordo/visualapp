import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Check, Eye } from 'lucide-react';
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
// 1. Mental Whiteboard: Inspect -> Hold (+ Transform) -> Reconstruct -> Proof
// =========================================================================
interface MentalWhiteboardStageProps {
  problem: MentalWhiteboardProblem;
  mode: 'benchmark' | 'practice';
  submitted: boolean;
  forceSubmitSignal: number;
  onReadyForResponse: () => void;
  onSubmit: (result: CanvasSubmissionResult) => void;
}

export const MentalWhiteboardStage: React.FC<MentalWhiteboardStageProps> = ({
  problem,
  mode,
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

  // Reset on new problem
  useEffect(() => {
    setPhase('inspect');
    setPhaseProgress(0);
    setSelected(new Set());
    setShowOriginalOverlay(false);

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
  }, [problem.id]);

  // Handle timeout submission from parent
  useEffect(() => {
    if (forceSubmitSignal > 0 && !submitted) {
      handleFinalize();
    }
  }, [forceSubmitSignal]);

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
        ? `Exact match (${intersection}/${targetSet.size} cells, 100% precision).`
        : `${intersection}/${targetSet.size} target cells matched (${Math.round(iou * 100)}% spatial IoU).`,
    };
  };

  const handleFinalize = () => {
    if (submitted) return;
    onSubmit(evaluateReconstruction());
  };

  const n = problem.gridSize;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Mental Canvas Stage */}
      <div className="lg:col-span-7 border border-rule bg-white p-5">
        <div className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-rule">
          <div className="text-xs font-mono text-ink-muted">
            {phase === 'inspect' && 'Phase 1 of 3 · Inspect Pattern'}
            {phase === 'hold' && 'Phase 2 of 3 · Hold Mental Afterimage'}
            {phase === 'reconstruct' &&
              (submitted
                ? 'Verification · Spatial Overlay'
                : 'Phase 3 of 3 · Reconstruct on Drafting Grid')}
          </div>
          <div className="text-xs font-mono tabular-nums text-ink">
            {phase === 'reconstruct'
              ? `${selected.size} / ${problem.targetCells.length} cells plotted`
              : `${Math.round((1 - phaseProgress) * 100)}% remaining`}
          </div>
        </div>

        {/* Phase progress rule */}
        {phase !== 'reconstruct' && (
          <div className="w-full h-1 bg-parchment mb-5 overflow-hidden">
            <div
              className={`h-full transition-none ${
                phase === 'inspect' ? 'bg-blueprint' : 'bg-amber-lab'
              }`}
              style={{ width: `${Math.round(phaseProgress * 100)}%` }}
            />
          </div>
        )}

        {/* Active Grid or Blank Hold Canvas */}
        <div className="w-full min-h-[300px] sm:min-h-[340px] flex flex-col items-center justify-center drafting-grid border border-rule p-5">
          {phase === 'hold' ? (
            <div className="text-center max-w-sm py-8">
              <div className="w-10 h-10 mx-auto mb-4 relative">
                <div className="absolute inset-x-0 top-1/2 h-px bg-ink-muted" />
                <div className="absolute inset-y-0 left-1/2 w-px bg-ink-muted" />
              </div>
              <p className="text-sm font-semibold text-ink mb-1.5">
                {problem.transformLabel}
              </p>
              <p className="text-xs text-ink-muted">
                Keep the geometry projected on your mental whiteboard until the grid unlocks.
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
                    // Verification overlay
                    if (isTarget && isSelected) {
                      cellClasses = 'bg-verified text-white';
                      cellContent = <Check className="w-4 h-4" />;
                    } else if (isTarget && !isSelected) {
                      cellClasses =
                        'bg-amber-soft ring-2 ring-inset ring-amber-lab text-amber-lab';
                      cellContent = (
                        <span className="text-[10px] font-mono font-semibold">
                          MISS
                        </span>
                      );
                    } else if (!isTarget && isSelected) {
                      cellClasses = 'bg-crimson-soft ring-2 ring-inset ring-crimson text-crimson';
                      cellContent = (
                        <span className="text-xs font-mono font-semibold">✕</span>
                      );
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

      {/* Right Control & Directive Deck */}
      <div className="lg:col-span-5 space-y-4">
        <div className="border border-rule bg-white p-5">
          <p className="text-xs font-mono text-ink-muted mb-1">
            Transformation Directive
          </p>
          <p className="text-base font-semibold text-ink mb-2">
            {problem.transformLabel}
          </p>
          <p className="text-sm text-ink-muted leading-relaxed">
            {problem.prompt}
          </p>
        </div>

        {phase === 'reconstruct' && !submitted && (
          <div className="border border-rule bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Grid
              </button>
              <button
                type="button"
                onClick={handleFinalize}
                disabled={selected.size === 0}
                className="px-5 py-2.5 text-sm font-semibold bg-blueprint text-white hover:bg-blueprint-dark transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                Submit Reconstruction
              </button>
            </div>
            <p className="text-xs text-ink-muted">
              Click squares to toggle cells on the {n}×{n} drafting plate. Target contains{' '}
              <span className="font-mono font-medium text-ink">
                {problem.targetCells.length}
              </span>{' '}
              active cells.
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
                  ? 'Show Transformed Solution'
                  : 'Inspect Original Source Pattern'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// 2. Blind Grid Spatial Updating: Inspect -> Stepping (Blind) -> Plot -> Proof
// =========================================================================
interface BlindGridStageProps {
  problem: BlindGridProblem;
  mode: 'benchmark' | 'practice';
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
  }, [problem.id]);

  useEffect(() => {
    if (forceSubmitSignal > 0 && !submitted) {
      finalizePick(pickedCell);
    }
  }, [forceSubmitSignal]);

  const finalizePick = (cell: [number, number] | null) => {
    if (submitted) return;
    if (!cell) {
      onSubmit({
        correct: false,
        partialScore: 0,
        summaryText: `No coordinate plotted. Target was (${problem.targetPos[0] + 1}, ${problem.targetPos[1] + 1}).`,
      });
      return;
    }
    const dist =
      Math.abs(cell[0] - problem.targetPos[0]) +
      Math.abs(cell[1] - problem.targetPos[1]);
    const correct = dist === 0;
    onSubmit({
      correct,
      partialScore: correct ? 1 : 0,
      summaryText: correct
        ? `Exact coordinate located at Row ${cell[0] + 1}, Col ${cell[1] + 1}.`
        : `Plotted (${cell[0] + 1}, ${cell[1] + 1}) — Manhattan error: ${dist} ${dist === 1 ? 'cell' : 'cells'} from target (${problem.targetPos[0] + 1}, ${problem.targetPos[1] + 1}).`,
    });
  };

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'respond' || submitted) return;
    const coord: [number, number] = [r, c];
    setPickedCell(coord);
    finalizePick(coord);
  };

  const n = problem.gridSize;
  const colLetters = 'ABCDEFG'.slice(0, n).split('');

  // Path coordinates for post-trial vector proof overlay (in SVG percentage 0..100 coordinates)
  const cellCenterPct = (pos: [number, number]) => ({
    x: ((pos[1] + 0.5) / n) * 100,
    y: ((pos[0] + 0.5) / n) * 100,
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Coordinate Grid Stage */}
      <div className="lg:col-span-7 border border-rule bg-white p-5">
        <div className="flex items-center justify-between gap-4 pb-3 mb-4 border-b border-rule">
          <div className="text-xs font-mono text-ink-muted">
            {phase === 'inspect' && 'Phase 1 of 3 · Memorize Start & Heading'}
            {phase === 'stepping' &&
              `Phase 2 of 3 · Blind Mental Updating (${activeStepIdx + 1}/${problem.steps.length})`}
            {phase === 'respond' &&
              (submitted
                ? 'Verification · Full Trajectory Proof'
                : 'Phase 3 of 3 · Click Final Coordinate')}
          </div>
          <div className="text-xs font-mono text-ink">
            {problem.egocentric ? 'Egocentric Turns' : 'Cardinal Compass'}
          </div>
        </div>

        <div className="w-full min-h-[310px] sm:min-h-[350px] flex items-center justify-center drafting-grid border border-rule p-4">
          {phase === 'stepping' ? (
            <div className="w-full max-w-md text-center py-10 px-6 border border-rule bg-white">
              <div className="text-xs font-mono text-ink-muted mb-2">
                Command {String(activeStepIdx + 1).padStart(2, '0')} of{' '}
                {String(problem.steps.length).padStart(2, '0')}
              </div>
              <div className="text-2xl font-semibold text-ink tracking-tight mb-3">
                {problem.steps[activeStepIdx]?.instruction}
              </div>
              <div className="text-xs text-ink-muted">
                Update the marker position mentally on the {n}×{n} coordinate plane.
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[330px]">
              {/* Column axis headers */}
              <div
                className="grid mb-1 pl-6"
                style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
              >
                {colLetters.map((ch) => (
                  <div
                    key={ch}
                    className="text-center text-[11px] font-mono text-ink-muted"
                  >
                    {ch}
                  </div>
                ))}
              </div>

              <div className="flex items-stretch">
                {/* Row axis headers */}
                <div
                  className="grid pr-2 w-6 shrink-0"
                  style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: n }).map((_, r) => (
                    <div
                      key={r}
                      className="flex items-center justify-end text-[11px] font-mono text-ink-muted"
                    >
                      {r + 1}
                    </div>
                  ))}
                </div>

                {/* Coordinate grid + optional vector proof SVG */}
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
                                title="Spatial landmark"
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
                              <span className="text-[10px] font-mono font-bold">
                                END
                              </span>
                            )}
                            {submitted && isPicked && !isTarget && (
                              <span className="text-xs font-mono font-bold">✕</span>
                            )}
                          </button>
                        );
                      }),
                    )}
                  </div>

                  {/* Step-by-step vector path overlay during verification */}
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

      {/* Right Directive & Sequence Transcript */}
      <div className="lg:col-span-5 space-y-4">
        <div className="border border-rule bg-white p-5">
          <p className="text-xs font-mono text-ink-muted mb-1">
            Spatial Updating Protocol
          </p>
          <p className="text-sm text-ink leading-relaxed mb-3">
            {problem.prompt}
          </p>
          <div className="text-xs font-mono text-ink-muted flex flex-wrap gap-x-4 gap-y-1">
            <span>Grid: {n}×{n}</span>
            <span>·</span>
            <span>Steps: {problem.steps.length}</span>
            <span>·</span>
            <span>Diamonds mark fixed landmarks</span>
          </div>
        </div>

        {/* Show step transcript ONLY during verification in practice mode */}
        {submitted && mode === 'practice' && (
          <div className="border border-rule bg-white p-5">
            <p className="text-xs font-mono text-ink-muted mb-2.5">
              Trajectory Proof Log
            </p>
            <ol className="space-y-1.5 text-xs font-mono text-ink">
              <li className="flex justify-between text-ink-muted">
                <span>00. Start Position</span>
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
                    {String(idx + 1).padStart(2, '0')}. {s.instruction}
                  </span>
                  <span className="text-blueprint font-medium">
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
