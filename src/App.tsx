import { useCallback, useEffect, useState } from 'react';
import {
  AppView,
  BenchmarkSession,
  DomainId,
  OrthogonStore,
  TrialRecord,
} from './types/spatial';
import {
  createDefaultStore,
  loadStore,
  recordBenchmarkSession,
  recordPracticeTrial,
  saveStore,
} from './engine/storage';
import { BenchmarksOverview } from './components/views/BenchmarksOverview';
import { DrillsDirectoryView } from './components/views/DrillsDirectoryView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { ScienceProtocolView } from './components/views/ScienceProtocolView';
import { BenchmarkRunner } from './components/session/BenchmarkRunner';
import { PracticeDrillRunner } from './components/session/PracticeDrillRunner';

const NAV_ITEMS: { id: Exclude<AppView, 'active_benchmark' | 'active_drill'>; label: string }[] = [
  { id: 'benchmarks', label: 'Benchmarks' },
  { id: 'drills', label: 'Drills' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'science', label: 'Science' },
];

export default function App() {
  const [store, setStore] = useState<OrthogonStore>(() => loadStore());
  const [view, setView] = useState<AppView>('benchmarks');
  const [activeDrillDomain, setActiveDrillDomain] =
    useState<DomainId>('mental_rotation');
  const [selectedBenchmarkId, setSelectedBenchmarkId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    saveStore(store);
  }, [store]);

  const handleToggleVividness = useCallback((enabled: boolean) => {
    setStore((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        collectVividness: enabled,
      },
    }));
  }, []);

  const handleStartBenchmark = useCallback(() => {
    setView('active_benchmark');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartDrill = useCallback((domain: DomainId) => {
    setActiveDrillDomain(domain);
    setView('active_drill');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBenchmarkComplete = useCallback((session: BenchmarkSession) => {
    setStore((prev) => recordBenchmarkSession(prev, session));
    setSelectedBenchmarkId(session.id);
    setView('analytics');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRecordPracticeTrial = useCallback(
    (trial: TrialRecord, isAdaptive: boolean) => {
      setStore((prev) => recordPracticeTrial(prev, trial, isAdaptive));
    },
    [],
  );

  const handleImportStore = useCallback((nextStore: OrthogonStore) => {
    setStore(nextStore);
    setSelectedBenchmarkId(null);
  }, []);

  const handleResetStore = useCallback(() => {
    setStore(createDefaultStore());
    setSelectedBenchmarkId(null);
  }, []);

  const navigateTab = (
    target: Exclude<AppView, 'active_benchmark' | 'active_drill'>,
  ) => {
    setView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      {/* Top Bar Contract: 1-row, 3-zone header (Brand · 4 Nav Links · 1 Primary Action) */}
      <header className="sticky top-0 z-30 bg-paper/95 border-b border-rule">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={() => navigateTab('benchmarks')}
            className="text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 hover:text-blueprint transition-colors"
          >
            Orthogon
          </button>

          {/* Zone 2: 4 clean single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                view === item.id ||
                (item.id === 'drills' && view === 'active_drill') ||
                (item.id === 'benchmarks' && view === 'active_benchmark');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-ink border-blueprint font-semibold'
                      : 'text-ink-muted border-transparent hover:text-ink hover:border-rule-strong'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleStartBenchmark}
              className="px-4 py-2 text-xs font-semibold bg-blueprint text-white hover:bg-blueprint-dark transition-colors whitespace-nowrap shrink-0"
            >
              Start Benchmark
            </button>
          </div>
        </div>

        {/* Compact mobile navigation row (stays well under 15% mobile height) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-rule bg-paper px-4 flex items-center justify-between gap-2 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              view === item.id ||
              (item.id === 'drills' && view === 'active_drill') ||
              (item.id === 'benchmarks' && view === 'active_benchmark');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`py-2.5 px-1 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-ink border-blueprint font-semibold'
                    : 'text-ink-muted border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1">
        {view === 'benchmarks' && (
          <BenchmarksOverview
            store={store}
            onStartBenchmark={handleStartBenchmark}
            onStartDrill={handleStartDrill}
            onOpenAnalytics={() => navigateTab('analytics')}
          />
        )}

        {view === 'drills' && (
          <DrillsDirectoryView
            store={store}
            onStartDrill={handleStartDrill}
            onToggleVividness={handleToggleVividness}
          />
        )}

        {view === 'analytics' && (
          <AnalyticsView
            store={store}
            selectedBenchmarkId={selectedBenchmarkId}
            onSelectBenchmark={setSelectedBenchmarkId}
            onStartBenchmark={handleStartBenchmark}
            onStartDrill={handleStartDrill}
            onImportStore={handleImportStore}
            onResetStore={handleResetStore}
          />
        )}

        {view === 'science' && (
          <ScienceProtocolView
            onStartBenchmark={handleStartBenchmark}
            onStartDrill={handleStartDrill}
          />
        )}

        {view === 'active_benchmark' && (
          <BenchmarkRunner
            collectVividness={store.preferences.collectVividness}
            onToggleVividness={handleToggleVividness}
            onComplete={handleBenchmarkComplete}
            onCancel={() => navigateTab('benchmarks')}
          />
        )}

        {view === 'active_drill' && (
          <PracticeDrillRunner
            initialDomain={activeDrillDomain}
            adaptiveState={store.adaptive}
            collectVividness={store.preferences.collectVividness}
            onRecordTrial={handleRecordPracticeTrial}
            onBack={() => navigateTab('drills')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-rule bg-paper mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-ink-muted">
          <span>
            Orthogon Spatial Reasoning &amp; Visualization Lab · Static Client-Side Edition
          </span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigateTab('science')}
              className="hover:text-ink transition-colors"
            >
              Research Basis
            </button>
            <button
              type="button"
              onClick={() => navigateTab('analytics')}
              className="hover:text-ink transition-colors"
            >
              Backup &amp; Export
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
