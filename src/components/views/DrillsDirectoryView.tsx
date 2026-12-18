import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { DomainId, OrthogonStore } from '../../types/spatial';

interface DrillsDirectoryViewProps {
  store: OrthogonStore;
  onStartDrill: (domain: DomainId) => void;
  onToggleVividness: (enabled: boolean) => void;
}

type FilterKey = 'all' | '3d_spatial' | 'mental_canvas';

export const DrillsDirectoryView: React.FC<DrillsDirectoryViewProps> = ({
  store,
  onStartDrill,
  onToggleVividness,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');

  const visibleDomains = DOMAIN_ORDER.filter((id) => {
    if (filter === 'all') return true;
    if (filter === '3d_spatial') {
      return (
        id === 'mental_rotation' ||
        id === 'cube_folding' ||
        id === 'cross_sections' ||
        id === 'orthographic'
      );
    }
    return id === 'mental_whiteboard' || id === 'blind_grid';
  });

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-xs font-mono text-ink-muted mb-1">
            Deliberate Practice · Adaptive Difficulty &amp; Interactive 3D Proofs
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Targeted Calibration Drills
          </h1>
        </div>

        {/* Interactive Category Filter Control */}
        <div className="flex items-center gap-1 bg-white p-1 border border-rule">
          {(
            [
              { key: 'all', label: 'All Six Modules' },
              { key: '3d_spatial', label: '3D Spatial (4)' },
              { key: 'mental_canvas', label: 'Mental Canvas (2)' },
            ] as { key: FilterKey; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-blueprint text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vividness Setting Bar */}
      <div className="border border-rule bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-ink-muted">
          <strong className="text-ink font-semibold">
            Metacognitive Vividness Rating:
          </strong>{' '}
          Prompt for a 1–5 mental clarity rating before answer verification to feed your Analytics calibration curve.
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-mono text-ink cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={store.preferences.collectVividness}
            onChange={(e) => onToggleVividness(e.target.checked)}
            className="w-4 h-4 accent-blueprint"
          />
          <span>
            {store.preferences.collectVividness ? 'Prompt Active' : 'Hidden'}
          </span>
        </label>
      </div>

      {/* Module Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleDomains.map((id) => {
          const d = DOMAINS[id];
          const adaptive = store.adaptive[id];
          const recentAcc =
            adaptive.recentOutcomes.length > 0
              ? Math.round(
                  (adaptive.recentOutcomes.filter(Boolean).length /
                    adaptive.recentOutcomes.length) *
                    100,
                )
              : null;

          return (
            <article
              key={id}
              className="border border-rule bg-white p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-ink-muted">
                  <span>
                    {d.index} · {d.uttalCategory}
                  </span>
                  <span>{d.sourceRef}</span>
                </div>
                <h2 className="text-lg font-bold text-ink">{d.title}</h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {d.summary}
                </p>
                <p className="text-xs text-ink pt-2 border-t border-rule/70">
                  <span className="font-semibold">Calibration strategy:</span>{' '}
                  {d.protocolNote}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-rule">
                <div className="flex items-center gap-3 text-xs font-mono text-ink-muted tabular-nums">
                  <span>
                    Adaptive: <strong className="text-ink">Tier {adaptive.currentTier}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Drills: <strong className="text-ink">{adaptive.totalCompleted}</strong>
                  </span>
                  {recentAcc !== null && (
                    <>
                      <span>·</span>
                      <span>
                        Recent: <strong className="text-ink">{recentAcc}%</strong>
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onStartDrill(id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-ink text-white hover:bg-blueprint transition-colors whitespace-nowrap"
                >
                  Launch Drill
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
