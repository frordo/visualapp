import React from 'react';
import { ArrowRight, Play, Compass } from 'lucide-react';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { DomainId, OrthogonStore } from '../../types/spatial';
import { SpatialRadarChart } from '../analytics/PsychometricCharts';
import { formatMs } from '../../engine/psychometrics';

interface BenchmarksOverviewProps {
  store: OrthogonStore;
  onStartBenchmark: () => void;
  onStartDrill: (domain: DomainId) => void;
  onOpenAnalytics: () => void;
}

export const BenchmarksOverview: React.FC<BenchmarksOverviewProps> = ({
  store,
  onStartBenchmark,
  onStartDrill,
  onOpenAnalytics,
}) => {
  const latest =
    store.benchmarks.length > 0
      ? store.benchmarks[store.benchmarks.length - 1]
      : null;
  const baseline = store.benchmarks.length > 1 ? store.benchmarks[0] : null;

  const radarScores = DOMAIN_ORDER.reduce(
    (acc, id) => {
      acc[id] = latest ? latest.domainSummaries[id]?.subScore ?? 0 : 0;
      return acc;
    },
    {} as Record<DomainId, number>,
  );

  const baselineRadar = baseline
    ? DOMAIN_ORDER.reduce(
        (acc, id) => {
          acc[id] = baseline.domainSummaries[id]?.subScore ?? 0;
          return acc;
        },
        {} as Record<DomainId, number>,
      )
    : null;

  const weakestDomain: DomainId | null = latest
    ? [...DOMAIN_ORDER].sort(
        (a, b) =>
          (latest.domainSummaries[a]?.subScore ?? 0) -
          (latest.domainSummaries[b]?.subScore ?? 0),
      )[0]
    : null;

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-10">
      {/* Asymmetric 2-Column Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 border border-rule bg-white p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <p className="text-xs font-mono text-ink-muted">
              Spatial Cognition &amp; Mental Imagery Lab · Client-Side Psychometrics
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink leading-[1.15] text-balance">
              Measure, calibrate, and expand your 3D spatial visualization.
            </h1>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed max-w-xl">
              Grounded in Uttal et al.&rsquo;s meta-analysis of 217 spatial training studies, Shepard&ndash;Metzler mental rotation, Sorby&rsquo;s engineering graphics curriculum, and active mental-whiteboard recall. Every drill ends with an interactive 3D visual proof so your mind&rsquo;s eye receives immediate error correction.
            </p>
          </div>

          <div className="pt-6 mt-6 border-t border-rule flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartBenchmark}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              {latest ? 'Run Timed Benchmark' : 'Start Baseline Benchmark'}
            </button>
            <button
              type="button"
              onClick={() => onStartDrill(weakestDomain ?? 'mental_rotation')}
              className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              {weakestDomain
                ? `Train Weakest: ${DOMAINS[weakestDomain].shortTitle}`
                : 'Open Practice Drills'}
            </button>
          </div>
        </div>

        {/* Right Hero Anchor: Live 6-Axis Spatial Radar Profile */}
        <div className="lg:col-span-5 border border-rule bg-white p-6 flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-rule">
            <h2 className="text-sm font-semibold text-ink">
              Spatial Profile Geometry
            </h2>
            {latest ? (
              <button
                type="button"
                onClick={onOpenAnalytics}
                className="text-xs font-mono text-blueprint hover:underline whitespace-nowrap"
              >
                Full Report →
              </button>
            ) : (
              <span className="text-xs font-mono text-ink-muted">
                Awaiting Baseline
              </span>
            )}
          </div>

          {latest ? (
            <>
              <div className="py-1">
                <SpatialRadarChart
                  scores={radarScores}
                  baselineScores={baselineRadar}
                />
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-ink-muted pt-2 border-t border-rule">
                <span>
                  Latest Run · {new Date(latest.completedAt).toLocaleDateString()}
                </span>
                {baselineRadar && <span>Dashed: Baseline Run 1</span>}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 drafting-grid border border-rule my-3 px-5">
              <div className="w-24 h-24 mb-4 opacity-70">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <polygon
                    points="50,8 88,29 88,71 50,92 12,71 12,29"
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="1.6"
                    strokeDasharray="3 3"
                  />
                  <polygon
                    points="50,24 73,37 73,63 50,76 27,63 27,37"
                    fill="#1D4ED8"
                    fillOpacity="0.08"
                    stroke="#C5C0B4"
                    strokeWidth="1"
                  />
                  <line x1="50" y1="8" x2="50" y2="92" stroke="#DDD9CF" strokeWidth="0.8" />
                  <line x1="12" y1="29" x2="88" y2="71" stroke="#DDD9CF" strokeWidth="0.8" />
                  <line x1="88" y1="29" x2="12" y2="71" stroke="#DDD9CF" strokeWidth="0.8" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-ink mb-1">
                No Baseline Profile Recorded Yet
              </p>
              <p className="text-xs text-ink-muted max-w-xs leading-relaxed">
                Complete the 18-item Formal Timed Benchmark (6–9 min) to map your 6-axis spatial polygon and Shepard&ndash;Metzler rotation speed.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Full-Width 4-Column Psychometric Readout Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-rule bg-white divide-y sm:divide-y-0 sm:divide-x divide-rule">
        <div className="p-5">
          <div className="text-xs font-mono text-ink-muted mb-1">
            Composite Spatial Index
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-semibold text-ink tabular-nums">
              {latest ? latest.compositeScore : '—'}
            </span>
            <span className="text-xs font-mono text-ink-muted">/ 100</span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            {latest && baseline
              ? `${latest.compositeScore - baseline.compositeScore >= 0 ? '+' : ''}${latest.compositeScore - baseline.compositeScore} pts vs Baseline`
              : 'Accuracy, tier & latency'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-mono text-ink-muted mb-1">
            Rotation Velocity
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-semibold text-ink tabular-nums">
              {latest?.rotationVelocityDegPerSec ?? '—'}
            </span>
            <span className="text-xs font-mono text-ink-muted">°/sec</span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            Shepard&ndash;Metzler RT slope
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-mono text-ink-muted mb-1">
            Mean Response Latency
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-semibold text-ink tabular-nums">
              {latest ? formatMs(latest.avgReactionMs) : '—'}
            </span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            {latest
              ? `${Math.round(latest.overallAccuracy * 100)}% overall precision`
              : 'Timed benchmark mean'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-mono text-ink-muted mb-1">
            Logged Assessments
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-mono font-semibold text-ink tabular-nums">
              {store.benchmarks.length}
            </span>
            <span className="text-xs font-mono text-ink-muted">
              runs · {store.practiceTrials.length} drills
            </span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            Stored locally · JSON exportable
          </div>
        </div>
      </section>

      {/* Six Evidence-Based Training Modules Matrix */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-ink">
              Six-Domain Spatial &amp; Imagery Curriculum
            </h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Launch any standalone module for adaptive practice with immediate interactive 3D proofs.
            </p>
          </div>
          <span className="text-xs font-mono text-ink-muted">
            Uttal 2×2 Spatial Typology + Active Mental Whiteboard
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DOMAIN_ORDER.map((id) => {
            const d = DOMAINS[id];
            const adaptive = store.adaptive[id];
            const benchScore = latest?.domainSummaries[id]?.subScore ?? null;
            const isWeakest = weakestDomain === id && latest !== null;

            return (
              <div
                key={id}
                className="border border-rule bg-white p-5 flex flex-col justify-between hover:border-rule-strong transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-ink-muted mb-2">
                    <span>
                      {d.index} · {d.uttalCategory}
                    </span>
                    {benchScore !== null && (
                      <span className="text-ink font-semibold tabular-nums">
                        {benchScore}/100
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-ink mb-1.5">
                    {d.title}
                  </h3>
                  <p className="text-sm text-ink-muted leading-relaxed mb-4">
                    {d.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-rule flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-ink-muted">
                    {isWeakest
                      ? 'Priority focus · Tier ' + adaptive.currentTier
                      : `${d.sourceRef.split(' ')[0]} · Tier ${adaptive.currentTier}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartDrill(id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blueprint hover:text-blueprint-dark transition-colors whitespace-nowrap"
                  >
                    Practice Drill
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
