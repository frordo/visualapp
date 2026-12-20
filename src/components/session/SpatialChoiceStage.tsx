import React, { useEffect, useMemo, useState } from 'react';
import { Check, X, Play, RotateCw, Eye, Layers, Compass, Box } from 'lucide-react';
import {
  BlockAssemblyProblem,
  CrossSectionProblem,
  CubeFoldingProblem,
  CubeRollingProblem,
  MentalRotationProblem,
  OctagonFlipProblem,
  OrthographicProblem,
  PaperFoldingProblem,
  PerspectiveTakingProblem,
} from '../../types/spatial';
import {
  Interactive3DViewport,
  Viewport3DConfig,
} from '../viewports/Interactive3DViewport';
import {
  CrossSectionShape2D,
  CubeNet2D,
  CubeRollingCandidate2D,
  IsometricCube2D,
  OctagonCandidate2D,
  OrthoElevation2D,
  PaperFoldSequence2D,
  PaperSheet2D,
  PerspectiveHorizon2D,
} from '../viewports/Drafting2DPrimitives';
import { renderPolycubeThumbnail } from '../../engine/threeStudio';
import { compassLabel } from '../../engine/generators/octagonFlip';

type ChoiceProblem =
  | MentalRotationProblem
  | CubeFoldingProblem
  | CrossSectionProblem
  | OrthographicProblem
  | PaperFoldingProblem
  | PerspectiveTakingProblem
  | BlockAssemblyProblem
  | OctagonFlipProblem
  | CubeRollingProblem;

interface SpatialChoiceStageProps {
  problem: ChoiceProblem;
  mode: 'benchmark' | 'practice';
  selectedIndex: number | null;
  submitted: boolean;
  onSelectCandidate: (index: number) => void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];

export const SpatialChoiceStage: React.FC<SpatialChoiceStageProps> = ({
  problem,
  mode,
  selectedIndex,
  submitted,
  onSelectCandidate,
}) => {
  const showProof = submitted && mode === 'practice';

  const [rotProgress, setRotProgress] = useState(0);
  const [rotPlaying, setRotPlaying] = useState(false);
  const [foldProgress, setFoldProgress] = useState(0);
  const [foldPlaying, setFoldPlaying] = useState(false);
  const [sliceSplit, setSliceSplit] = useState(0);
  const [snapOrthoSlice, setSnapOrthoSlice] = useState(false);
  const [snapOrthoView, setSnapOrthoView] = useState(false);
  const [paperUnfoldStep, setPaperUnfoldStep] = useState(0);
  const [snapObserverView, setSnapObserverView] = useState(false);
  const [assemblyProgress, setAssemblyProgress] = useState(0);
  const [assemblyPlaying, setAssemblyPlaying] = useState(false);
  const [stepAnimValue, setStepAnimValue] = useState(0);
  const [stepAnimPlaying, setStepAnimPlaying] = useState(false);

  useEffect(() => {
    setRotProgress(0);
    setRotPlaying(false);
    setFoldProgress(0);
    setFoldPlaying(false);
    setSliceSplit(0);
    setSnapOrthoSlice(false);
    setSnapOrthoView(false);
    setPaperUnfoldStep(0);
    setSnapObserverView(false);
    setAssemblyProgress(0);
    setAssemblyPlaying(false);
    setStepAnimValue(0);
    setStepAnimPlaying(false);
  }, [problem.id]);

  useEffect(() => {
    if (!rotPlaying) return;
    let raf = 0;
    const start = performance.now();
    const initial = rotProgress >= 0.99 ? 0 : rotProgress;
    const dur = 1100;
    const step = (now: number) => {
      const t = Math.min(1, initial + (now - start) / dur);
      setRotProgress(t);
      if (t < 1) raf = requestAnimationFrame(step);
      else setRotPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [rotPlaying]);

  useEffect(() => {
    if (!foldPlaying) return;
    let raf = 0;
    const start = performance.now();
    const initial = foldProgress >= 0.99 ? 0 : foldProgress;
    const dur = 1300;
    const step = (now: number) => {
      const t = Math.min(1, initial + (now - start) / dur);
      setFoldProgress(t);
      if (t < 1) raf = requestAnimationFrame(step);
      else setFoldPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [foldPlaying]);

  useEffect(() => {
    if (!assemblyPlaying) return;
    let raf = 0;
    const start = performance.now();
    const initial = assemblyProgress >= 0.99 ? 0 : assemblyProgress;
    const dur = 1250;
    const step = (now: number) => {
      const t = Math.min(1, initial + (now - start) / dur);
      setAssemblyProgress(t);
      if (t < 1) raf = requestAnimationFrame(step);
      else setAssemblyPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [assemblyPlaying]);

  useEffect(() => {
    if (!stepAnimPlaying) return;
    if (
      problem.domain !== 'octagon_flip' &&
      problem.domain !== 'cube_rolling'
    ) {
      return;
    }
    const maxSteps = problem.moves.length;
    let raf = 0;
    const start = performance.now();
    const initial = stepAnimValue >= maxSteps - 0.02 ? 0 : stepAnimValue;
    const msPerStep = problem.domain === 'octagon_flip' ? 880 : 620;
    const step = (now: number) => {
      const v = Math.min(maxSteps, initial + (now - start) / msPerStep);
      setStepAnimValue(v);
      if (v < maxSteps) raf = requestAnimationFrame(step);
      else setStepAnimPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [stepAnimPlaying, problem.id]);

  useEffect(() => {
    if (!showProof) return;
    if (problem.domain === 'mental_rotation') {
      setRotPlaying(true);
    } else if (problem.domain === 'cube_folding') {
      setFoldProgress(0);
      setFoldPlaying(true);
    } else if (problem.domain === 'cross_sections') {
      setSliceSplit(0.92);
      setSnapOrthoSlice(true);
    } else if (problem.domain === 'orthographic') {
      setSnapOrthoView(true);
    } else if (problem.domain === 'paper_folding') {
      setPaperUnfoldStep(problem.folds.length);
    } else if (problem.domain === 'perspective_taking') {
      setSnapObserverView(true);
    } else if (problem.domain === 'block_assembly') {
      setAssemblyProgress(0);
      setAssemblyPlaying(true);
    } else if (
      problem.domain === 'octagon_flip' ||
      problem.domain === 'cube_rolling'
    ) {
      setStepAnimValue(0);
      setStepAnimPlaying(true);
    }
  }, [showProof, problem.id]);

  const polycubeThumbnails = useMemo(() => {
    if (problem.domain === 'mental_rotation') {
      return problem.candidates.map((c) =>
        renderPolycubeThumbnail(
          `${problem.id}_${c.id}_${problem.showAnchorCube ? 'a' : 'm'}`,
          c.voxels,
          c.eulerRad,
          problem.showAnchorCube,
        ),
      );
    }
    if (problem.domain === 'block_assembly') {
      return problem.candidates.map((c) =>
        renderPolycubeThumbnail(
          `${problem.id}_${c.id}_asm`,
          c.voxels,
          c.eulerRad,
          false,
        ),
      );
    }
    return [];
  }, [problem]);

  useEffect(() => {
    if (submitted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === '1' || e.key === 'a' || e.key === 'A') onSelectCandidate(0);
      if (e.key === '2' || e.key === 'b' || e.key === 'B') onSelectCandidate(1);
      if (e.key === '3' || e.key === 'c' || e.key === 'C') onSelectCandidate(2);
      if (e.key === '4' || e.key === 'd' || e.key === 'D') onSelectCandidate(3);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitted, onSelectCandidate]);

  const viewportConfig = useMemo<Viewport3DConfig | null>(() => {
    if (problem.domain === 'mental_rotation') {
      return {
        mode: 'mental_rotation',
        voxels: problem.referenceVoxels,
        baseEuler: problem.referenceEulerRad,
        showAnchorCube: problem.showAnchorCube,
        targetQuaternion: problem.targetQuaternion,
        proofProgress: showProof ? rotProgress : 0,
      };
    }
    if (problem.domain === 'cross_sections') {
      return {
        mode: 'cross_sections',
        solidKind: problem.solidKind,
        planeNormal: problem.planeNormal,
        planeConstant: problem.planeConstant,
        splitAmount: showProof ? sliceSplit : 0,
        snapOrthoToSlice: showProof ? snapOrthoSlice : false,
      };
    }
    if (problem.domain === 'orthographic') {
      return {
        mode: 'orthographic',
        voxels: problem.voxels,
        gridSize: problem.gridSize,
        axis: problem.axis,
        snapOrtho: showProof ? snapOrthoView : false,
      };
    }
    if (problem.domain === 'cube_folding' && showProof) {
      return {
        mode: 'cube_folding_proof',
        faces: problem.faces,
        foldProgress,
      };
    }
    if (problem.domain === 'perspective_taking') {
      return {
        mode: 'perspective_taking',
        landmarks: problem.landmarks,
        observerAzimuthDeg: problem.observerAzimuthDeg,
        observerElevationDeg: problem.observerElevationDeg,
        overviewAzimuthDeg: problem.overviewAzimuthDeg,
        snapToObserver: showProof ? snapObserverView : false,
      };
    }
    if (problem.domain === 'block_assembly') {
      return {
        mode: 'block_assembly',
        bounds: problem.bounds,
        baseVoxels: problem.baseVoxels,
        pieceVoxels: problem.pieceVoxels,
        pieceInitialEulerRad: problem.pieceInitialEulerRad,
        showPiece: showProof,
        assemblyProgress: showProof ? assemblyProgress : 0,
      };
    }
    if (problem.domain === 'octagon_flip') {
      return {
        mode: 'octagon_flip',
        frontStartAngleDeg: problem.frontStartAngleDeg,
        backAfterHorizFlipAngleDeg: problem.backAfterHorizFlipAngleDeg,
        moves: problem.moves,
        stepFloat: showProof ? stepAnimValue : 0,
      };
    }
    if (problem.domain === 'cube_rolling') {
      return {
        mode: 'cube_rolling',
        gridSize: problem.gridSize,
        pathCells: problem.pathCells,
        moves: problem.moves,
        initialState: problem.initialState,
        stepFloat: showProof ? stepAnimValue : 0,
      };
    }
    return null;
  }, [
    problem,
    showProof,
    rotProgress,
    sliceSplit,
    snapOrthoSlice,
    snapOrthoView,
    foldProgress,
    snapObserverView,
    assemblyProgress,
    stepAnimValue,
  ]);

  const orthoAxisLabel =
    problem.domain === 'orthographic'
      ? problem.axis === 'front'
        ? 'Front view'
        : problem.axis === 'top'
          ? 'Top view'
          : 'Right-side view'
      : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 border border-rule bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-rule">
          <p className="text-xs text-ink-muted">
            {problem.domain === 'mental_rotation' &&
              `Reference shape · Turned ${problem.angularDisparityDeg}°${!problem.showAnchorCube ? ' · Single color' : ''}`}
            {problem.domain === 'cube_folding' &&
              (showProof
                ? `3D folded cube · ${problem.netName}`
                : `Flat cube net · ${problem.netName}`)}
            {problem.domain === 'cross_sections' &&
              `${problem.solidLabel} · Flat slice`}
            {problem.domain === 'orthographic' &&
              `${problem.gridSize}×${problem.gridSize} block shape · ${orthoAxisLabel}`}
            {problem.domain === 'paper_folding' &&
              (showProof
                ? `Unfold view · Step ${paperUnfoldStep} of ${problem.folds.length}`
                : `${problem.folds.length} folds · ${problem.punches.length} ${problem.punches.length > 1 ? 'punches' : 'punch'}`)}
            {problem.domain === 'perspective_taking' &&
              `${problem.landmarks.length} shapes · Station A (${problem.observerAzimuthDeg}°)`}
            {problem.domain === 'block_assembly' &&
              `${problem.bounds[0]}×${problem.bounds[1]}×${problem.bounds[2]} block · ${problem.pieceVoxels.length} missing cubes`}
            {problem.domain === 'octagon_flip' &&
              `Octagon · ${problem.moves.length} moves`}
            {problem.domain === 'cube_rolling' &&
              `${problem.gridSize}×${problem.gridSize} grid · ${problem.moves.length} rolls`}
          </p>
          {showProof && (
            <span className="text-xs text-blueprint font-medium">
              {problem.domain === 'paper_folding' ? 'Unfold view' : '3D solution'}
            </span>
          )}
        </div>

        {viewportConfig ? (
          <Interactive3DViewport
            config={viewportConfig}
            allowOrbit={
              showProof ||
              problem.domain === 'cross_sections' ||
              problem.domain === 'block_assembly'
            }
            heightClass={
              problem.domain === 'octagon_flip'
                ? 'h-[240px] sm:h-[260px]'
                : 'h-[320px] sm:h-[360px]'
            }
          />
        ) : problem.domain === 'cube_folding' ? (
          <CubeNet2D faces={problem.faces} />
        ) : problem.domain === 'paper_folding' ? (
          <PaperFoldSequence2D
            folds={problem.folds}
            punches={problem.punches}
            proofStageHoles={
              showProof ? problem.unfoldStages[paperUnfoldStep] : null
            }
            proofActiveCreaseIndex={
              showProof && paperUnfoldStep > 0
                ? problem.folds.length - paperUnfoldStep
                : null
            }
          />
        ) : null}

        {problem.domain === 'octagon_flip' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 border border-rule bg-paper p-3">
              <div className="flex items-center gap-2.5">
                <OctagonCandidate2D
                  compact
                  candidate={{
                    visibleSide: 'front',
                    arrowAngleDeg: problem.frontStartAngleDeg,
                  }}
                />
                <div className="text-xs leading-snug">
                  <div className="font-medium text-ink">Start: Front</div>
                  <div className="text-ink-muted">
                    Points {compassLabel(problem.frontStartAngleDeg)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 border-l border-rule pl-3">
                <OctagonCandidate2D
                  compact
                  candidate={{
                    visibleSide: 'back',
                    arrowAngleDeg: problem.backAfterHorizFlipAngleDeg,
                  }}
                />
                <div className="text-xs leading-snug">
                  <div className="font-medium text-ink">
                    Back (after Flip H)
                  </div>
                  <div className="text-ink-muted">
                    Points {compassLabel(problem.backAfterHorizFlipAngleDeg)}
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-rule bg-white divide-y divide-rule">
              {problem.moves.map((m, idx) => {
                const isActive =
                  showProof &&
                  stepAnimValue > idx &&
                  stepAnimValue <= idx + 1;
                const isDone = showProof && stepAnimValue >= idx + 1;
                return (
                  <div
                    key={idx}
                    className={`px-3 py-2 flex items-center justify-between text-xs ${
                      isActive
                        ? 'bg-blueprint-soft/60 text-blueprint font-medium'
                        : isDone
                          ? 'text-ink'
                          : 'text-ink-muted'
                    }`}
                  >
                    <span>
                      {idx + 1}. {m.label}
                    </span>
                    <span className="text-[11px]">{m.shortLabel}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {problem.domain === 'cube_rolling' && (
          <div className="border border-rule bg-paper px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted">
              Start: Top {problem.initialState.top} · Front{' '}
              {problem.initialState.front} · Right {problem.initialState.right}
            </span>
            <span className="text-blueprint font-medium">
              Path: {problem.moves.join(' → ')}
            </span>
          </div>
        )}

        <p className="text-sm text-ink-muted leading-relaxed">
          {problem.prompt}
        </p>

        {showProof && problem.domain === 'cross_sections' && (
          <div className="border border-rule bg-paper px-3.5 py-2.5 text-xs text-ink leading-relaxed">
            <span className="text-blueprint font-medium">Why: </span>
            {problem.planeDescription}
          </div>
        )}

        {showProof && (
          <div className="border-t border-rule pt-4 space-y-3">
            {problem.domain === 'mental_rotation' && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setRotPlaying(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  Play rotation
                </button>
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs text-ink-muted tabular-nums">
                  <span>0°</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={rotProgress}
                    onChange={(e) => {
                      setRotPlaying(false);
                      setRotProgress(Number(e.target.value));
                    }}
                    className="flex-1 accent-blueprint"
                  />
                  <span>{problem.angularDisparityDeg}°</span>
                </label>
              </div>
            )}

            {problem.domain === 'cube_folding' && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFoldPlaying(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Fold in 3D
                </button>
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs text-ink-muted">
                  <span>Flat</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={foldProgress}
                    onChange={(e) => {
                      setFoldPlaying(false);
                      setFoldProgress(Number(e.target.value));
                    }}
                    className="flex-1 accent-blueprint"
                  />
                  <span>Cube</span>
                </label>
              </div>
            )}

            {problem.domain === 'cross_sections' && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSnapOrthoSlice((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {snapOrthoSlice ? '3D angle view' : 'Look straight at cut'}
                </button>
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs text-ink-muted">
                  <span>Closed</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={sliceSplit}
                    onChange={(e) => setSliceSplit(Number(e.target.value))}
                    className="flex-1 accent-blueprint"
                  />
                  <span>Split</span>
                </label>
              </div>
            )}

            {problem.domain === 'orthographic' && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSnapOrthoView((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  {snapOrthoView
                    ? 'Return to 3D view'
                    : `Align camera to ${orthoAxisLabel.toLowerCase()}`}
                </button>
                <span className="text-xs text-ink-muted">
                  Drag to rotate and inspect the depth steps.
                </span>
              </div>
            )}

            {problem.domain === 'paper_folding' && (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-ink-muted whitespace-nowrap">
                  Unfold step:
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {problem.unfoldStages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPaperUnfoldStep(idx)}
                      className={`px-2.5 py-1 text-xs transition-colors ${
                        paperUnfoldStep === idx
                          ? 'bg-blueprint text-white font-medium'
                          : 'border border-rule bg-paper text-ink hover:bg-parchment'
                      }`}
                    >
                      {idx === 0
                        ? 'Punched'
                        : idx === problem.folds.length
                          ? 'Flat'
                          : `Unfold ${idx}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {problem.domain === 'perspective_taking' && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSnapObserverView((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  {snapObserverView
                    ? 'Return to overview'
                    : 'Move camera to Station A'}
                </button>
                <span className="text-xs text-ink-muted">
                  Drag to look around the board.
                </span>
              </div>
            )}

            {problem.domain === 'block_assembly' && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAssemblyPlaying(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
                >
                  <Box className="w-3.5 h-3.5" />
                  Slide piece into place
                </button>
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs text-ink-muted">
                  <span>Apart</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={assemblyProgress}
                    onChange={(e) => {
                      setAssemblyPlaying(false);
                      setAssemblyProgress(Number(e.target.value));
                    }}
                    className="flex-1 accent-blueprint"
                  />
                  <span>Fitted</span>
                </label>
              </div>
            )}

            {(problem.domain === 'octagon_flip' ||
              problem.domain === 'cube_rolling') && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStepAnimPlaying(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  {problem.domain === 'octagon_flip'
                    ? 'Replay flips'
                    : 'Roll die along path'}
                </button>
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs text-ink-muted tabular-nums">
                  <span>Start</span>
                  <input
                    type="range"
                    min={0}
                    max={problem.moves.length}
                    step={0.02}
                    value={stepAnimValue}
                    onChange={(e) => {
                      setStepAnimPlaying(false);
                      setStepAnimValue(Number(e.target.value));
                    }}
                    className="flex-1 accent-blueprint"
                  />
                  <span>Step {problem.moves.length}</span>
                </label>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="lg:col-span-6 space-y-3">
        <div className="flex items-center justify-between text-xs text-ink-muted px-0.5">
          <span>Pick the matching option (keys 1–4)</span>
          <span>1 of 4 is right</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {problem.candidates.map((cand, idx) => {
            const isSelected = selectedIndex === idx;
            const isCorrect = idx === problem.correctIndex;

            let borderStyle =
              'border-rule bg-white hover:border-blueprint hover:bg-blueprint-soft/25';
            if (submitted && mode === 'practice') {
              if (isCorrect) {
                borderStyle =
                  'border-verified bg-verified-soft/50 ring-1 ring-verified';
              } else if (isSelected && !isCorrect) {
                borderStyle =
                  'border-crimson bg-crimson-soft/60 ring-1 ring-crimson';
              } else {
                borderStyle = 'border-rule bg-white opacity-60';
              }
            } else if (isSelected) {
              borderStyle =
                'border-blueprint bg-blueprint-soft/40 ring-1 ring-blueprint';
            }

            return (
              <button
                key={cand.id}
                type="button"
                disabled={submitted}
                onClick={() => onSelectCandidate(idx)}
                className={`group relative border p-3.5 text-left transition-colors flex flex-col justify-between ${borderStyle} disabled:cursor-default`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-medium text-ink">
                    Option {OPTION_KEYS[idx]}
                  </span>
                  {submitted && mode === 'practice' && isCorrect && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-verified">
                      <Check className="w-3.5 h-3.5" />
                      Right
                    </span>
                  )}
                  {submitted && mode === 'practice' && isSelected && !isCorrect && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-crimson">
                      <X className="w-3.5 h-3.5" />
                      Your pick
                    </span>
                  )}
                </div>

                <div className="w-full flex items-center justify-center bg-[#FAF9F6] border border-rule/80 overflow-hidden">
                  {(problem.domain === 'mental_rotation' ||
                    problem.domain === 'block_assembly') && (
                    <img
                      src={polycubeThumbnails[idx]}
                      alt={`3D block option ${OPTION_KEYS[idx]}`}
                      className="w-full h-[142px] object-contain bg-white"
                    />
                  )}
                  {problem.domain === 'cube_folding' && (
                    <IsometricCube2D view={problem.candidates[idx]} />
                  )}
                  {problem.domain === 'cross_sections' && (
                    <CrossSectionShape2D shape={problem.candidates[idx]} />
                  )}
                  {problem.domain === 'orthographic' && (
                    <OrthoElevation2D grid={problem.candidates[idx]} />
                  )}
                  {problem.domain === 'paper_folding' && (
                    <PaperSheet2D holes={problem.candidates[idx].holes} />
                  )}
                  {problem.domain === 'perspective_taking' && (
                    <PerspectiveHorizon2D items={problem.candidates[idx].items} />
                  )}
                  {problem.domain === 'octagon_flip' && (
                    <OctagonCandidate2D candidate={problem.candidates[idx]} />
                  )}
                  {problem.domain === 'cube_rolling' && (
                    <CubeRollingCandidate2D candidate={problem.candidates[idx]} />
                  )}
                </div>

                <div className="mt-2.5 min-h-[20px]">
                  {problem.domain === 'cross_sections' && (
                    <div className="text-xs font-medium text-ink text-center truncate">
                      {problem.candidates[idx].label}
                    </div>
                  )}
                  {problem.domain === 'octagon_flip' && (
                    <div className="text-xs text-ink text-center">
                      {problem.candidates[idx].visibleSide === 'front'
                        ? 'Front (light)'
                        : 'Back (dark)'}{' '}
                      · {compassLabel(problem.candidates[idx].arrowAngleDeg)}
                    </div>
                  )}
                  {submitted &&
                    mode === 'practice' &&
                    problem.domain === 'mental_rotation' && (
                      <div className="text-xs text-ink-muted">
                        {problem.candidates[idx].distractorType === 'target'
                          ? `Rotated ${problem.angularDisparityDeg}° copy`
                          : problem.candidates[idx].distractorType === 'mirror'
                            ? 'Mirrored copy'
                            : 'Different block shape'}
                      </div>
                    )}
                  {submitted &&
                    mode === 'practice' &&
                    problem.domain === 'block_assembly' && (
                      <div className="text-xs text-ink-muted">
                        {problem.candidates[idx].distractorType === 'exact_fit'
                          ? 'Fits the cutout'
                          : problem.candidates[idx].distractorType === 'mirror'
                            ? 'Mirrored piece (will not fit)'
                            : 'One block is in the wrong spot'}
                      </div>
                    )}
                  {submitted &&
                    mode === 'practice' &&
                    (problem.domain === 'cube_folding' ||
                      problem.domain === 'paper_folding' ||
                      problem.domain === 'perspective_taking' ||
                      problem.domain === 'octagon_flip' ||
                      problem.domain === 'cube_rolling') &&
                    problem.candidates[idx].reason && (
                      <div className="text-xs text-ink-muted leading-snug mt-0.5">
                        {problem.candidates[idx].reason}
                      </div>
                    )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
