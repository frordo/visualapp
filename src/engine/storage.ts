import {
  AdaptiveDomainState,
  BenchmarkSession,
  DomainId,
  OrthogonStore,
  TrialRecord,
  UserPreferences,
} from '../types/spatial';
import { DOMAIN_ORDER } from '../data/domains';
import { nextAdaptiveTier } from './psychometrics';

const STORAGE_KEY = 'orthogon_spatial_lab_v1';

export function createDefaultStore(): OrthogonStore {
  const adaptive = {} as Record<DomainId, AdaptiveDomainState>;
  for (const id of DOMAIN_ORDER) {
    adaptive[id] = {
      currentTier: 2,
      recentOutcomes: [],
      totalCompleted: 0,
    };
  }
  return {
    version: 1,
    benchmarks: [],
    practiceTrials: [],
    adaptive,
    preferences: {
      collectVividness: true,
      audioFeedback: false,
    },
  };
}

export function loadStore(): OrthogonStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStore();
    const parsed = JSON.parse(raw) as Partial<OrthogonStore>;
    return normalizeStore(parsed);
  } catch {
    return createDefaultStore();
  }
}

export function saveStore(store: OrthogonStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function normalizeStore(parsed: Partial<OrthogonStore>): OrthogonStore {
  const base = createDefaultStore();
  const benchmarks = Array.isArray(parsed.benchmarks) ? parsed.benchmarks : [];
  const practiceTrials = Array.isArray(parsed.practiceTrials)
    ? parsed.practiceTrials
    : [];

  const adaptive = { ...base.adaptive };
  if (parsed.adaptive && typeof parsed.adaptive === 'object') {
    for (const id of DOMAIN_ORDER) {
      const entry = parsed.adaptive[id];
      if (entry) {
        adaptive[id] = {
          currentTier:
            entry.currentTier === 1 ||
            entry.currentTier === 2 ||
            entry.currentTier === 3 ||
            entry.currentTier === 4
              ? entry.currentTier
              : 2,
          recentOutcomes: Array.isArray(entry.recentOutcomes)
            ? entry.recentOutcomes.slice(-20)
            : [],
          totalCompleted:
            typeof entry.totalCompleted === 'number' ? entry.totalCompleted : 0,
        };
      }
    }
  }

  const preferences: UserPreferences = {
    collectVividness:
      typeof parsed.preferences?.collectVividness === 'boolean'
        ? parsed.preferences.collectVividness
        : base.preferences.collectVividness,
    audioFeedback:
      typeof parsed.preferences?.audioFeedback === 'boolean'
        ? parsed.preferences.audioFeedback
        : base.preferences.audioFeedback,
  };

  return {
    version: 1,
    benchmarks,
    practiceTrials,
    adaptive,
    preferences,
  };
}

export function recordPracticeTrial(
  store: OrthogonStore,
  trial: TrialRecord,
  isAdaptive: boolean,
): OrthogonStore {
  const prevAdaptive = store.adaptive[trial.domain];
  const nextOutcomes = [...prevAdaptive.recentOutcomes, trial.correct].slice(-12);
  const nextTier = isAdaptive
    ? nextAdaptiveTier(prevAdaptive.currentTier, nextOutcomes)
    : prevAdaptive.currentTier;

  return {
    ...store,
    practiceTrials: [...store.practiceTrials, trial].slice(-500),
    adaptive: {
      ...store.adaptive,
      [trial.domain]: {
        currentTier: nextTier,
        recentOutcomes: nextOutcomes,
        totalCompleted: prevAdaptive.totalCompleted + 1,
      },
    },
  };
}

export function recordBenchmarkSession(
  store: OrthogonStore,
  session: BenchmarkSession,
): OrthogonStore {
  return {
    ...store,
    benchmarks: [...store.benchmarks, session].slice(-100),
  };
}

export function validateImportedStore(rawText: string): {
  ok: boolean;
  store?: OrthogonStore;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'File does not contain a valid JSON object.' };
    }
    if (
      !Array.isArray(parsed.benchmarks) &&
      !Array.isArray(parsed.practiceTrials)
    ) {
      return {
        ok: false,
        error: 'JSON file is missing Orthogon benchmark or trial records.',
      };
    }
    return { ok: true, store: normalizeStore(parsed) };
  } catch {
    return { ok: false, error: 'Could not parse JSON file. Check file integrity.' };
  }
}

export function exportStoreJson(store: OrthogonStore): void {
  const blob = new Blob([JSON.stringify(store, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `orthogon-spatial-backup-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
