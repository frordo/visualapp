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
  computeRotationRegression,
  formatDuration,
  formatMs,
} from '../../engine/psychometrics';
import { exportStoreJson, validateImportedStore } from '../../engine/storage';
import { DomainId, OrthogonStore, TrialRecord } from '../../types/spatial';
import {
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

  const firstBenchmark =
    store.benchmarks.length > 1 ? store.benchmarks[0] : null;

  const allTrials: TrialRecord[] = useMemo(() => {
    const fromBench = store.benchmarks.flatMap((b) => b.trials);
    return [...fromBench, ...store.practiceTrials];
  }, [store]);

  const scopedTrials =
    scope === 'selected_run' && activeBenchmark
      ? activeBenchmark.trials
      : allTrials;

  const rotationData = useMemo(
    () => computeRotationRegression(scopedTrials),
    [scopedTrials],
  );

  const domainBreakdown = useMemo(() => {
    return DOMAIN_ORDER.map((id) => {
      const list = scopedTrials.filter((t) => t.domain === id);
      const count = list.length;
      const accuracy =
        count > 0
          ? list.reduce((acc, t) => acc + t.partialScore, 0) / count
          : null;
      const avgMs =
        count > 0
          ? list.reduce((acc, t) => acc + t.reactionTimeMs, 0) / count
          : null;
      return { id, count, accuracy, avgMs };
    });
  }, [scopedTrials]);

  const radarScores = useMemo(() => {
    const out = {} as Record<DomainId, number>;
    for (const id of DOMAIN_ORDER) {
      out[id] = activeBenchmark?.domainSummaries[id]?.subScore ?? 0;
    }
    return out;
  }, [activeBenchmark]);

  const firstRunRadar = useMemo(() => {
    if (!firstBenchmark || firstBenchmark.id === activeBenchmark?.id) {
      return null;
    }
    const out = {} as Record<DomainId, number>;
    for (const id of DOMAIN_ORDER) {
      out[id] = firstBenchmark.domainSummaries[id]?.subScore ?? 0;
    }
    return out;
  }, [firstBenchmark, activeBenchmark]);

  const lowestDomain: DomainId | null = useMemo(() => {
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
          msg: `Imported ${result.store.benchmarks.length} mixed sets and ${result.store.practiceTrials.length} practice puzzles.`,
        });
      } else {
        setImportNotice({
          type: 'err',
          msg: result.error ?? 'Could not read backup file.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-xs text-ink-muted mb-1">
            Personal log saved in your browser
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            History &amp; Stats
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white p-1 border border-rule">
            <button
              type="button"
              onClick={() => setScope('selected_run')}
              className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap ${
                scope === 'selected_run'
                  ? 'bg-blueprint text-white font-medium'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Selected set
            </button>
            <button
              type="button"
              onClick={() => setScope('all_trials')}
              className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap ${
                scope === 'all_trials'
                  ? 'bg-blueprint text-white font-medium'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              All puzzles ({allTrials.length})
            </button>
          </div>
        </div>
      </div>

      {activeBenchmark && lowestDomain ? (
        <div className="border border-rule bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-ink-muted tabular-nums">
              Mixed set from {new Date(activeBenchmark.completedAt).toLocaleString()} · Total time {formatDuration(activeBenchmark.durationSec)}
            </div>
            <div className="text-base text-ink">
              Score:{' '}
              <span className="font-semibold text-blueprint tabular-nums">
                {activeBenchmark.compositeScore}/100
              </span>{' '}
              · Accuracy:{' '}
              <span className="tabular-nums">
                {Math.round(activeBenchmark.overallAccuracy * 100)}%
              </span>{' '}
              · Lowest category: {DOMAINS[lowestDomain].title} (
              <span className="tabular-nums">
                {activeBenchmark.domainSummaries[lowestDomain].subScore}/100
              </span>
              )
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartDrill(lowestDomain)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors shrink-0 whitespace-nowrap"
          >
            Practice {DOMAINS[lowestDomain].shortTitle.toLowerCase()}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="border border-rule bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">
              No mixed set finished yet
            </h2>
            <p className="text-sm text-ink-muted mt-1">
              Complete a 22-puzzle mixed set (untimed or timed) to see your category chart and compare runs over time.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartBenchmark}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors shrink-0 whitespace-nowrap"
          >
            Start mixed set
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-rule bg-white p-5 space-y-3">
          <div className="flex items-baseline justify-between border-b border-rule pb-2.5">
            <h2 className="text-sm font-semibold text-ink">
              Scores by puzzle type
            </h2>
            <span className="text-xs text-ink-muted">0 to 100</span>
          </div>
          {activeBenchmark ? (
            <SpatialRadarChart
              scores={radarScores}
              baselineScores={firstRunRadar}
            />
          ) : (
            <div className="h-[270px] flex items-center justify-center bg-paper border border-rule text-xs text-ink-muted">
              Finish a mixed set to populate this chart
            </div>
          )}
        </div>

        <div className="lg:col-span-7 border border-rule bg-white p-5 space-y-3">
          <div className="flex items-baseline justify-between border-b border-rule pb-2.5">
            <h2 className="text-sm font-semibold text-ink">Score over runs</h2>
            <span className="text-xs text-ink-muted">
              Solid: score · Dashed: accuracy %
            </span>
          </div>
          <LongitudinalTrendChart benchmarks={store.benchmarks} />
          {activeBenchmark && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 pt-3 border-t border-rule">
              {DOMAIN_ORDER.map((id) => {
                const s = activeBenchmark.domainSummaries[id];
                return (
                  <div key={id} className="bg-paper border border-rule p-2.5">
                    <div className="text-xs text-ink-muted truncate">
                      {DOMAINS[id].shortTitle}
                    </div>
                    <div className="text-base font-semibold text-ink tabular-nums mt-0.5">
                      {s.subScore}
                    </div>
                    <div className="text-[11px] text-ink-muted tabular-nums">
                      {Math.round(s.accuracy * 100)}% · {formatMs(s.avgReactionMs)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-rule bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2.5">
            <h2 className="text-sm font-semibold text-ink">
              3D block rotation: time vs turn angle
            </h2>
            <span className="text-xs text-ink-muted tabular-nums">
              {rotationData.points.length > 0
                ? `${rotationData.points.length} puzzles plotted`
                : 'Time (s) vs angle (°)'}
            </span>
          </div>
          <RotationRegressionChart data={rotationData} />
          <p className="text-xs text-ink-muted leading-relaxed">
            Plots how long each 3D block rotation puzzle took against how far the shape was turned. Blue dots are correct answers and red dots are misses.
          </p>
        </div>

        <div className="border border-rule bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2.5">
            <h2 className="text-sm font-semibold text-ink">
              Breakdown by puzzle type
            </h2>
            <span className="text-xs text-ink-muted">
              {scope === 'selected_run' && activeBenchmark
                ? 'Selected set'
                : 'All saved puzzles'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-rule text-ink-muted">
                  <th className="py-2 pr-3 font-medium">Puzzle</th>
                  <th className="py-2 px-2 font-medium text-right">Count</th>
                  <th className="py-2 px-2 font-medium text-right">Accuracy</th>
                  <th className="py-2 pl-2 font-medium text-right">Avg time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule/70 tabular-nums">
                {domainBreakdown.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 text-ink">
                      {DOMAINS[row.id].shortTitle}
                    </td>
                    <td className="py-2 px-2 text-right text-ink-muted">
                      {row.count}
                    </td>
                    <td className="py-2 px-2 text-right text-ink">
                      {row.accuracy !== null
                        ? `${Math.round(row.accuracy * 100)}%`
                        : '—'}
                    </td>
                    <td className="py-2 pl-2 text-right text-ink-muted">
                      {row.avgMs !== null ? formatMs(row.avgMs) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {store.benchmarks.length > 0 && (
        <section className="border border-rule bg-white">
          <div className="px-5 py-3.5 border-b border-rule flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Past mixed sets</h2>
            <span className="text-xs text-ink-muted">
              Click any row to view its breakdown
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-rule bg-paper text-xs text-ink-muted">
                  <th className="py-2.5 px-4 font-medium">Set</th>
                  <th className="py-2.5 px-4 font-medium">Date</th>
                  <th className="py-2.5 px-4 font-medium">Score</th>
                  <th className="py-2.5 px-4 font-medium">Accuracy</th>
                  <th className="py-2.5 px-4 font-medium">Avg time</th>
                  <th className="py-2.5 px-4 font-medium">Total time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-xs tabular-nums">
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
                      <td className="py-3 px-4 font-medium">#{runNum}</td>
                      <td className="py-3 px-4 text-ink-muted">
                        {new Date(b.completedAt).toLocaleDateString()} ·{' '}
                        {new Date(b.completedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 font-medium text-blueprint">
                        {b.compositeScore}/100
                      </td>
                      <td className="py-3 px-4">
                        {Math.round(b.overallAccuracy * 100)}%
                      </td>
                      <td className="py-3 px-4">{formatMs(b.avgReactionMs)}</td>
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

      <section className="border border-rule bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Backup &amp; local data
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Your history stays in this browser. Export a JSON file to back it up or move it to another device.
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
                Reset data
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-crimson">Clear all history?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetStore();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1.5 bg-crimson text-white font-medium"
                >
                  Clear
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
            className={`flex items-center gap-2 text-xs px-3 py-2 border ${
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
