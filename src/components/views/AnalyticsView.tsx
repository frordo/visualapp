import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Upload,
  Trash2,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import {
  computeCalibration,
  computeRotationRegression,
  formatDuration,
  formatMs,
} from '../../engine/psychometrics';
import { exportStoreJson, validateImportedStore } from '../../engine/storage';
import { DomainId, OrthogonStore, TrialRecord } from '../../types/spatial';
import {
  CalibrationCurveChart,
  LongitudinalTrendChart,
  RotationRegressionChart,
  SpatialRadarChart,
} from '../analytics/PsychometricCharts';

interface AnalyticsViewProps {
  store: OrthogonStore;
  selectedBenchmarkId: string | null;
  onSelectBenchmark: (id: string | null) => void;
  onStartBenchmark: () => void;
  onStartDrill: (domain: DomainId) => void;
  onImportStore: (nextStore: OrthogonStore) => void;
  onResetStore: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  store,
  selectedBenchmarkId,
  onSelectBenchmark,
  onStartBenchmark,
  onStartDrill,
  onImportStore,
  onResetStore,
}) => {
  const [scope, setScope] = useState<'selected_run' | 'all_trials'>('selected_run');
  const [confirmReset, setConfirmReset] = useState(false);
  const [importNotice, setImportNotice] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeBenchmark = useMemo(() => {
    if (store.benchmarks.length === 0) return null;
    if (selectedBenchmarkId) {
      const found = store.benchmarks.find((b) => b.id === selectedBenchmarkId);
      if (found) return found;
    }
    return store.benchmarks[store.benchmarks.length - 1];
  }, [store.benchmarks, selectedBenchmarkId]);

  const baselineBenchmark =
    store.benchmarks.length > 1 ? store.benchmarks[0] : null;

  const allTrials: TrialRecord[] = useMemo(() => {
    const fromBench = store.benchmarks.flatMap((b) => b.trials);
    return [...fromBench, ...store.practiceTrials];
  }, [store]);

  const scopedTrials =
    scope === 'selected_run' && activeBenchmark
      ? activeBenchmark.trials
      : allTrials;

  const rotationRegression = useMemo(
    () => computeRotationRegression(scopedTrials),
    [scopedTrials],
  );
  const calibration = useMemo(
    () => computeCalibration(scopedTrials),
    [scopedTrials],
  );

  const radarScores = useMemo(() => {
    const out = {} as Record<DomainId, number>;
    for (const id of DOMAIN_ORDER) {
      out[id] = activeBenchmark?.domainSummaries[id]?.subScore ?? 0;
    }
    return out;
  }, [activeBenchmark]);

  const baselineRadar = useMemo(() => {
    if (!baselineBenchmark || baselineBenchmark.id === activeBenchmark?.id) {
      return null;
    }
    const out = {} as Record<DomainId, number>;
    for (const id of DOMAIN_ORDER) {
      out[id] = baselineBenchmark.domainSummaries[id]?.subScore ?? 0;
    }
    return out;
  }, [baselineBenchmark, activeBenchmark]);

  const weakestDomain: DomainId | null = useMemo(() => {
    if (!activeBenchmark) return null;
    return [...DOMAIN_ORDER].sort(
      (a, b) =>
        (activeBenchmark.domainSummaries[a]?.subScore ?? 0) -
        (activeBenchmark.domainSummaries[b]?.subScore ?? 0),
    )[0];
  }, [activeBenchmark]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const result = validateImportedStore(text);
      if (result.ok && result.store) {
        onImportStore(result.store);
        setImportNotice({
          type: 'ok',
          msg: `Imported ${result.store.benchmarks.length} benchmarks and ${result.store.practiceTrials.length} drill trials.`,
        });
      } else {
        setImportNotice({
          type: 'err',
          msg: result.error ?? 'Failed to import JSON backup.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      {/* Header & Scope Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-xs font-mono text-ink-muted mb-1">
            Psychometric Debrief &amp; Longitudinal Analytics
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Spatial Performance Telemetry
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white p-1 border border-rule">
            <button
              type="button"
              onClick={() => setScope('selected_run')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                scope === 'selected_run'
                  ? 'bg-blueprint text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Selected Benchmark
            </button>
            <button
              type="button"
              onClick={() => setScope('all_trials')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                scope === 'all_trials'
                  ? 'bg-blueprint text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              All Recorded Trials ({allTrials.length})
            </button>
          </div>
        </div>
      </div>

      {/* Diagnostic Banner when a Benchmark exists */}
      {activeBenchmark && weakestDomain ? (
        <div className="border border-rule bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-ink-muted">
              Inspecting Run from {new Date(activeBenchmark.completedAt).toLocaleString()} · Duration {formatDuration(activeBenchmark.durationSec)}
            </div>
            <div className="text-base font-semibold text-ink">
              Composite Spatial Index:{' '}
              <span className="font-mono text-blueprint tabular-nums">
                {activeBenchmark.compositeScore}/100
              </span>{' '}
              · Primary training opportunity:{' '}
              <span>{DOMAINS[weakestDomain].title}</span> (
              <span className="font-mono tabular-nums">
                {activeBenchmark.domainSummaries[weakestDomain].subScore}/100
              </span>
              )
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartDrill(weakestDomain)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-blueprint text-white hover:bg-blueprint-dark transition-colors shrink-0 whitespace-nowrap"
          >
            Drill {DOMAINS[weakestDomain].shortTitle}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="border border-rule bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-ink">
              No Formal Benchmark Completed Yet
            </h2>
            <p className="text-sm text-ink-muted mt-1">
              Run your first 18-item timed benchmark to generate your 6-axis radar profile, mental rotation velocity slope, and metacognitive calibration curve.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartBenchmark}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-blueprint text-white hover:bg-blueprint-dark transition-colors shrink-0 whitespace-nowrap"
          >
            Start Baseline Benchmark
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary Charts Grid: Radar + Longitudinal Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-rule bg-white p-5 space-y-3">
          <div className="flex items-baseline justify-between border-b border-rule pb-2.5">
            <h2 className="text-sm font-bold text-ink">
              6-Axis Domain Profile
            </h2>
            <span className="text-xs font-mono text-ink-muted">
              Scale 0–100
            </span>
          </div>
          {activeBenchmark ? (
            <SpatialRadarChart
              scores={radarScores}
              baselineScores={baselineRadar}
            />
          ) : (
            <div className="h-[270px] flex items-center justify-center bg-paper border border-rule text-xs font-mono text-ink-muted">
              Awaiting baseline benchmark
            </div>
          )}
        </div>

        <div className="lg:col-span-7 border border-rule bg-white p-5 space-y-3">
          <div className="flex items-baseline justify-between border-b border-rule pb-2.5">
            <h2 className="text-sm font-bold text-ink">
              Longitudinal Benchmark Trajectory
            </h2>
            <span className="text-xs font-mono text-ink-muted">
              Solid: Composite · Dashed: Raw Accuracy %
            </span>
          </div>
          <LongitudinalTrendChart benchmarks={store.benchmarks} />
          {activeBenchmark && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-3 border-t border-rule">
              {DOMAIN_ORDER.map((id) => {
                const s = activeBenchmark.domainSummaries[id];
                return (
                  <div key={id} className="bg-paper border border-rule p-2.5">
                    <div className="text-[11px] font-medium text-ink-muted truncate">
                      {DOMAINS[id].shortTitle}
                    </div>
                    <div className="text-base font-mono font-semibold text-ink tabular-nums mt-0.5">
                      {s.subScore}
                    </div>
                    <div className="text-[10px] font-mono text-ink-muted tabular-nums">
                      {Math.round(s.accuracy * 100)}% · {formatMs(s.avgReactionMs)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Deep Psychometrics Grid: Shepard-Metzler Regression + Vividness Calibration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-rule bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2.5">
            <h2 className="text-sm font-bold text-ink">
              Shepard&ndash;Metzler Mental Rotation Slope
            </h2>
            <span className="text-xs font-mono text-ink-muted tabular-nums">
              {rotationRegression.velocityDegPerSec
                ? `Velocity: ${rotationRegression.velocityDegPerSec}°/s · R² = ${rotationRegression.rSquared?.toFixed(2)}`
                : 'RT (s) vs Angular Disparity (°)'}
            </span>
          </div>
          <RotationRegressionChart data={rotationRegression} />
          <p className="text-xs text-ink-muted leading-relaxed">
            In Shepard &amp; Metzler&rsquo;s (1971) paradigm, response time rises linearly with angular disparity because the mind rotates solids continuously through intermediate orientations. Training lowers the slope (higher °/sec velocity).
          </p>
        </div>

        <div className="border border-rule bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2.5">
            <h2 className="text-sm font-bold text-ink">
              Metacognitive Vividness Calibration
            </h2>
            <span className="text-xs font-mono text-ink-muted tabular-nums">
              {calibration.calibrationError !== null
                ? `Calibration MAE: ${(calibration.calibrationError * 100).toFixed(1)}% (n=${calibration.totalRated})`
                : 'Vividness (V1–V5) vs Accuracy %'}
            </span>
          </div>
          <CalibrationCurveChart
            bins={calibration.bins}
            totalRated={calibration.totalRated}
          />
          <p className="text-xs text-ink-muted leading-relaxed">
            Compares your subjective mental clarity rating (1–5) against actual accuracy. Points tracking the dashed diagonal indicate well-calibrated spatial metacognition; points below signal overconfident imagery.
          </p>
        </div>
      </div>

      {/* Benchmark History Table */}
      {store.benchmarks.length > 0 && (
        <section className="border border-rule bg-white">
          <div className="px-5 py-3.5 border-b border-rule flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">
              Recorded Benchmark Assessments
            </h2>
            <span className="text-xs font-mono text-ink-muted">
              Click any run to inspect
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-rule bg-paper text-[11px] font-mono text-ink-muted">
                  <th className="py-2.5 px-4 font-medium">Run</th>
                  <th className="py-2.5 px-4 font-medium">Completed</th>
                  <th className="py-2.5 px-4 font-medium">Composite</th>
                  <th className="py-2.5 px-4 font-medium">Accuracy</th>
                  <th className="py-2.5 px-4 font-medium">Mean RT</th>
                  <th className="py-2.5 px-4 font-medium">Rot. Speed</th>
                  <th className="py-2.5 px-4 font-medium">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-xs font-mono tabular-nums">
                {[...store.benchmarks].reverse().map((b, revIdx) => {
                  const runNum = store.benchmarks.length - revIdx;
                  const isSelected = activeBenchmark?.id === b.id;
                  return (
                    <tr
                      key={b.id}
                      onClick={() => {
                        onSelectBenchmark(b.id);
                        setScope('selected_run');
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blueprint-soft/60 text-ink'
                          : 'hover:bg-paper text-ink'
                      }`}
                    >
                      <td className="py-3 px-4 font-semibold">
                        #{String(runNum).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-4 text-ink-muted">
                        {new Date(b.completedAt).toLocaleDateString()} ·{' '}
                        {new Date(b.completedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 font-semibold text-blueprint">
                        {b.compositeScore}/100
                      </td>
                      <td className="py-3 px-4">
                        {Math.round(b.overallAccuracy * 100)}%
                      </td>
                      <td className="py-3 px-4">{formatMs(b.avgReactionMs)}</td>
                      <td className="py-3 px-4">
                        {b.rotationVelocityDegPerSec
                          ? `${b.rotationVelocityDegPerSec}°/s`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-ink-muted">
                        {formatDuration(b.durationSec)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Local Data Portability (GitHub Pages Static Persistence) */}
      <section className="border border-rule bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-ink">
              Local Storage Backup &amp; Portability
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Because Orthogon runs 100% client-side on GitHub Pages with zero tracking servers, export a JSON backup anytime to transfer your longitudinal records between browsers or devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => exportStoreJson(store)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-rule bg-white text-crimson hover:bg-crimson-soft transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset Data
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-crimson font-medium">Clear all runs?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetStore();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1.5 bg-crimson text-white font-medium"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 border border-rule bg-paper text-ink"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {importNotice && (
          <div
            className={`flex items-center gap-2 text-xs font-mono px-3 py-2 border ${
              importNotice.type === 'ok'
                ? 'border-verified bg-verified-soft text-verified'
                : 'border-crimson bg-crimson-soft text-crimson'
            }`}
          >
            {importNotice.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{importNotice.msg}</span>
          </div>
        )}
      </section>
    </div>
  );
};
