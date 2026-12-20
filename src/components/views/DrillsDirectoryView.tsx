import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DOMAINS, DOMAIN_ORDER } from '../../data/domains';
import { DomainId, OrthogonStore } from '../../types/spatial';

interface DrillsDirectoryViewProps {
  store: OrthogonStore;
  onStartDrill: (domain: DomainId) => void;
}

type FilterKey = 'all' | '3d_solids' | 'flips_pov' | 'mental_canvas';

export const DrillsDirectoryView: React.FC<DrillsDirectoryViewProps> = ({
  store,
  onStartDrill,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');

  const visibleDomains = DOMAIN_ORDER.filter((id) => {
    if (filter === 'all') return true;
    if (filter === '3d_solids') {
      return (
        id === 'mental_rotation' ||
        id === 'cube_folding' ||
        id === 'cross_sections' ||
        id === 'orthographic' ||
        id === 'block_assembly'
      );
    }
    if (filter === 'flips_pov') {
      return (
        id === 'octagon_flip' ||
        id === 'cube_rolling' ||
        id === 'paper_folding' ||
        id === 'perspective_taking'
      );
    }
    return id === 'mental_whiteboard' || id === 'blind_grid';
  });

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-xs text-ink-muted mb-1">
            All drills support untimed and timed modes
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Practice Drills
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-white p-1 border border-rule">
          {(
            [
              { key: 'all', label: 'All 11' },
              { key: '3d_solids', label: '3D shapes (5)' },
              { key: 'flips_pov', label: 'Flips & turns (4)' },
              { key: 'mental_canvas', label: 'Memory & grids (2)' },
            ] as { key: FilterKey; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-blueprint text-white font-medium'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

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
                <div className="text-xs text-ink-muted">{d.category}</div>
                <h2 className="text-lg font-semibold text-ink">{d.title}</h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {d.summary}
                </p>
                <p className="text-xs text-ink-muted pt-2 border-t border-rule/70 leading-relaxed">
                  Tip: {d.tip}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-rule">
                <div className="flex items-center gap-3 text-xs text-ink-muted tabular-nums">
                  <span>Level {adaptive.currentTier}</span>
                  <span>·</span>
                  <span>{adaptive.totalCompleted} done</span>
                  {recentAcc !== null && (
                    <>
                      <span>·</span>
                      <span>Recent: {recentAcc}%</span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onStartDrill(id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-ink text-white hover:bg-blueprint transition-colors whitespace-nowrap"
                >
                  Open drill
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
