import React, { useEffect, useMemo, useState } from 'react';
import { Check, X, Play, RotateCw, Eye, Layers } from 'lucide-react';
import {
  CrossSectionProblem,
  CubeFoldingProblem,
  MentalRotationProblem,
  OrthographicProblem,
} from '../../types/spatial';
import {
  Interactive3DViewport,
  Viewport3DConfig,
} from '../viewports/Interactive3DViewport';
import {
  CrossSectionShape2D,
  CubeNet2D,
  IsometricCube2D,
  OrthoElevation2D,
} from '../viewports/Drafting2DPrimitives';
import { renderPolycubeThumbnail } from '../../engine/threeStudio';

type ChoiceProblem =
  | MentalRotationProblem
  | CubeFoldingProblem
  | CrossSectionProblem
  | OrthographicProblem;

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

  // Proof animation controls
  const [rotProgress, setRotProgress] = useState(0);
  const [rotPlaying, setRotPlaying] = useState(false);
  const [foldProgress, setFoldProgress] = useState(0.15);
  const [foldPlaying, setFoldPlaying] = useState(false);
  const [sliceSplit, setSliceSplit] = useState(0);
  const [snapOrthoSlice, setSnapOrthoSlice] = useState(false);
  const [snapOrthoView, setSnapOrthoView] = useState(false);

  // Reset proof sliders whenever item changes
  useEffect(() => {
    setRotProgress(0);
    setRotPlaying(false);
    setFoldProgress(0.15);
    setFoldPlaying(false);
    setSliceSplit(0);
    setSnapOrthoSlice(false);
    setSnapOrthoView(false);
  }, [problem.id]);

  // Smooth auto-play for proof sliders when triggered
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

  // Trigger pleasant automatic visual proof reveal upon practice submission
  useEffect(() => {
    if (!showProof) return;
    if (problem.domain === 'mental_rotation') {
      setRotPlaying(true);
    } else if (problem.domain === 'cube_folding') {
      setFoldProgress(0);
      setFoldPlaying(true);
    } else if (problem.domain === 'cross_sections') {
      setSliceSplit(0.85);
    } else if (problem.domain === 'orthographic') {
      setSnapOrthoView(true);
    }
  }, [showProof, problem.id]);

  // Pre-render 3D candidate thumbnails for Mental Rotation via singleton offscreen renderer
  const rotationThumbnails = useMemo(() => {
    if (problem.domain !== 'mental_rotation') return [];
    return problem.candidates.map((c) =>
      renderPolycubeThumbnail(`${problem.id}_${c.id}`, c.voxels, c.eulerRad),
    );
  }, [problem]);

  // Keyboard shortcuts 1-4 for fast benchmark/practice selection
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
        planeVisualPos: problem.planeVisualPos,
        planeVisualEuler: problem.planeVisualEuler,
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
    return null;
  }, [
    problem,
    showProof,
    rotProgress,
    sliceSplit,
    snapOrthoSlice,
    snapOrthoView,
    foldProgress,
  ]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Stimulus & Interactive 3D Proof Viewport */}
      <div className="lg:col-span-6 border border-rule bg-white p-5 space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="text-xs font-mono text-ink-muted">
              {problem.domain === 'mental_rotation' &&
                `Reference Solid · Disparity ${problem.angularDisparityDeg}°`}
              {problem.domain === 'cube_folding' &&
                (showProof
                  ? `Interactive 3D Fold Proof · ${problem.netName}`
                  : `Unfolded Architectural Net · ${problem.netName}`)}
              {problem.domain === 'cross_sections' &&
                `${problem.solidLabel} · Slicing Plane`}
              {problem.domain === 'orthographic' &&
                `Isometric Structure · Target: ${problem.axis.toUpperCase()} View`}
            </p>
          </div>
          {showProof && (
            <span className="text-xs font-mono text-blueprint font-medium">
              3D Verification Unlocked
            </span>
          )}
        </div>

        {/* Main 3D WebGL or 2D Net Stage */}
        {viewportConfig ? (
          <Interactive3DViewport
            config={viewportConfig}
            allowOrbit={showProof || problem.domain === 'cross_sections'}
          />
        ) : (
          problem.domain === 'cube_folding' && <CubeNet2D faces={problem.faces} />
        )}

        <p className="text-sm text-ink-muted leading-relaxed">
          {problem.prompt}
          {problem.domain === 'cross_sections' && (
            <span className="block mt-1.5 text-xs font-mono text-ink">
              Plane specification: {problem.planeDescription}
            </span>
          )}
        </p>

        {/* Interactive 3D Proof Controls (Practice Verification Only) */}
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
                  Animate Rotation
                </button>
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs font-mono text-ink-muted">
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
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs font-mono text-ink-muted">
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {snapOrthoSlice ? 'Isometric View' : 'Align to Cut Plane'}
                </button>
                <label className="flex-1 min-w-[160px] flex items-center gap-2 text-xs font-mono text-ink-muted">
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
                    ? 'Return to 3/4 Isometric'
                    : `Snap Camera to ${problem.axis.toUpperCase()} Elevation`}
                </button>
                <span className="text-xs text-ink-muted">
                  Drag viewport anytime to inspect hidden step depths.
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right 2x2 Candidate Response Matrix */}
      <div className="lg:col-span-6 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono text-ink-muted px-0.5">
          <span>Select Exact Match (Keys 1–4)</span>
          <span>4 Candidates · 1 Valid</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {problem.candidates.map((cand, idx) => {
            const isSelected = selectedIndex === idx;
            const isCorrect = idx === problem.correctIndex;

            let borderStyle =
              'border-rule bg-white hover:border-blueprint hover:bg-blueprint-soft/30';
            if (submitted && mode === 'practice') {
              if (isCorrect) {
                borderStyle = 'border-verified bg-verified-soft/50 ring-1 ring-verified';
              } else if (isSelected && !isCorrect) {
                borderStyle = 'border-crimson bg-crimson-soft/60 ring-1 ring-crimson';
              } else {
                borderStyle = 'border-rule bg-white opacity-60';
              }
            } else if (isSelected) {
              borderStyle = 'border-blueprint bg-blueprint-soft/40 ring-1 ring-blueprint';
            }

            return (
              <button
                key={cand.id}
                type="button"
                disabled={submitted}
                onClick={() => onSelectCandidate(idx)}
                className={`group relative border p-3 text-left transition-colors ${borderStyle} disabled:cursor-default`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono font-semibold text-ink">
                    Option {OPTION_KEYS[idx]}
                  </span>
                  {submitted && mode === 'practice' && isCorrect && (
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-verified">
                      <Check className="w-3.5 h-3.5" />
                      Correct
                    </span>
                  )}
                  {submitted && mode === 'practice' && isSelected && !isCorrect && (
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-crimson">
                      <X className="w-3.5 h-3.5" />
                      Selected
                    </span>
                  )}
                </div>

                <div className="w-full flex items-center justify-center bg-white border border-rule/70 overflow-hidden">
                  {problem.domain === 'mental_rotation' && (
                    <img
                      src={rotationThumbnails[idx]}
                      alt={`3D Polycube Option ${OPTION_KEYS[idx]}`}
                      className="w-full h-[142px] object-contain"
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
                </div>

                {/* Clean unboxed sub-caption */}
                <div className="mt-2 min-h-[18px] text-xs text-ink-muted">
                  {problem.domain === 'cross_sections' && (
                    <span className="font-medium text-ink">
                      {problem.candidates[idx].label}
                    </span>
                  )}
                  {submitted &&
                    mode === 'practice' &&
                    problem.domain === 'mental_rotation' && (
                      <span className="font-mono text-[11px]">
                        {problem.candidates[idx].distractorType === 'target'
                          ? `Exact ${problem.angularDisparityDeg}° rigid rotation`
                          : problem.candidates[idx].distractorType === 'mirror'
                            ? 'Mirror enantiomer (reflected)'
                            : 'Altered limb geometry'}
                      </span>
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
