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
  const firstRun = store.benchmarks.length > 1 ? store.benchmarks[0] : null;

  const radarScores = DOMAIN_ORDER.reduce(
    (acc, id) => {
      acc[id] = latest ? latest.domainSummaries[id]?.subScore ?? 0 : 0;
      return acc;
    },
    {} as Record<DomainId, number>,
  );

  const firstRunRadar = firstRun
    ? DOMAIN_ORDER.reduce(
        (acc, id) => {
          acc[id] = firstRun.domainSummaries[id]?.subScore ?? 0;
          return acc;
        },
        {} as Record<DomainId, number>,
      )
    : null;

  const lowestDomain: DomainId | null = latest
    ? [...DOMAIN_ORDER].sort(
        (a, b) =>
          (latest.domainSummaries[a]?.subScore ?? 0) -
          (latest.domainSummaries[b]?.subScore ?? 0),
      )[0]
    : null;

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-10">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 border border-rule bg-white p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <p className="text-xs text-ink-muted">
              11 spatial puzzle types · Untimed or timed
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink leading-[1.15]">
              3D spatial puzzles and interactive visual solutions.
            </h1>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed max-w-xl">
              Practice rotating blocks, folding cube nets, slicing 3D solids, reading flat side views, flipping two-sided octagons, rolling dice, and tracking hidden grids. Every practice puzzle lets you inspect or animate the 3D answer afterward.
            </p>
          </div>

          <div className="pt-6 mt-6 border-t border-rule flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartBenchmark}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              {latest ? 'Run mixed set' : 'Try a mixed set'}
            </button>
            <button
              type="button"
              onClick={() => onStartDrill(lowestDomain ?? 'mental_rotation')}
              className="inline-flex items-center gap-2 px-4 py-3 text-sm border border-rule bg-paper text-ink hover:bg-parchment transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              {lowestDomain
                ? `Practice ${DOMAINS[lowestDomain].shortTitle.toLowerCase()}`
                : 'Open practice drills'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 border border-rule bg-white p-6 flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-rule">
            <h2 className="text-sm font-medium text-ink">
              Scores by puzzle type
            </h2>
            {latest ? (
              <button
                type="button"
                onClick={onOpenAnalytics}
                className="text-xs text-blueprint hover:underline whitespace-nowrap"
              >
                View history →
              </button>
            ) : (
              <span className="text-xs text-ink-muted">No sets finished yet</span>
            )}
          </div>

          {latest ? (
            <>
              <div className="py-1">
                <SpatialRadarChart
                  scores={radarScores}
                  baselineScores={firstRunRadar}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-ink-muted pt-2 border-t border-rule">
                <span>
                  Latest set · {new Date(latest.completedAt).toLocaleDateString()}
                </span>
                {firstRunRadar && <span>Dashed line: first set</span>}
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
              <p className="text-sm font-medium text-ink mb-1">
                No mixed set saved yet
              </p>
              <p className="text-xs text-ink-muted max-w-xs leading-relaxed">
                Finish a 22-puzzle mixed set (untimed or timed) to see your scores across all 11 categories here.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 border border-rule bg-white divide-y sm:divide-y-0 sm:divide-x divide-rule">
        <div className="p-5">
          <div className="text-xs text-ink-muted mb-1">Latest set score</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-semibold text-ink tabular-nums">
              {latest ? latest.compositeScore : '—'}
            </span>
            <span className="text-xs text-ink-muted">/ 100</span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            {latest && firstRun
              ? `${latest.compositeScore - firstRun.compositeScore >= 0 ? '+' : ''}${latest.compositeScore - firstRun.compositeScore} vs first set`
              : 'From 22-puzzle mixed sets'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-ink-muted mb-1">Latest accuracy</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-semibold text-ink tabular-nums">
              {latest ? `${Math.round(latest.overallAccuracy * 100)}%` : '—'}
            </span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            Correct answers in last set
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-ink-muted mb-1">Average time</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-semibold text-ink tabular-nums">
              {latest ? formatMs(latest.avgReactionMs) : '—'}
            </span>
          </div>
          <div className="text-xs text-ink-muted mt-1">Per puzzle in last set</div>
        </div>

        <div className="p-5">
          <div className="text-xs text-ink-muted mb-1">Saved locally</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-semibold text-ink tabular-nums">
              {store.benchmarks.length}
            </span>
            <span className="text-xs text-ink-muted tabular-nums">
              sets · {store.practiceTrials.length} practice
            </span>
          </div>
          <div className="text-xs text-ink-muted mt-1">
            Stored in your browser
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              All 11 puzzle types
            </h2>
            <p className="text-sm text-ink-muted mt-0.5">
              Pick any puzzle below to practice untimed or timed, with interactive solutions after each answer.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DOMAIN_ORDER.map((id) => {
            const d = DOMAINS[id];
            const adaptive = store.adaptive[id];
            const setScore = latest?.domainSummaries[id]?.subScore ?? null;
            const isLowest = lowestDomain === id && latest !== null;

            return (
              <div
                key={id}
                className="border border-rule bg-white p-5 flex flex-col justify-between hover:border-rule-strong transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted mb-2">
                    <span>{d.category}</span>
                    {setScore !== null && (
                      <span className="text-ink tabular-nums">
                        {setScore}/100
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-ink mb-1.5">
                    {d.title}
                  </h3>
                  <p className="text-sm text-ink-muted leading-relaxed mb-4">
                    {d.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-rule flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-muted">
                    {isLowest
                      ? `Lowest in last set · Level ${adaptive.currentTier}`
                      : `Level ${adaptive.currentTier}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartDrill(id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blueprint hover:text-blueprint-dark transition-colors whitespace-nowrap"
                  >
                    Practice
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
