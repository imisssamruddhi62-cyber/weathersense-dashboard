import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DB_PATHS } from '@/lib/firebase';
import { classifyFirebaseError, type AppError } from '@/lib/errors';
import { parseHistory, parseLatest } from '@/services/normalize';
import {
  cycleConnection,
  subscribeConnection,
  subscribeHistory,
  subscribeLatest,
} from '@/services/weatherService';
import type { HistoryRecord, NormalizedReading } from '@/types/weather';

export interface LatestState {
  /** connecting: waiting for the first snapshot. ready: listener delivered a snapshot. error: listener failed. */
  phase: 'connecting' | 'ready' | 'error';
  reading: NormalizedReading | null;
  /** Set when a record exists but cannot be used. */
  malformedReason: string | null;
  error: AppError | null;
  /** Browser clock time when the last snapshot arrived. This is NOT the device's measurement time. */
  receivedAt: number | null;
}

export interface HistoryState {
  /** idle: nobody has asked for history yet. */
  phase: 'idle' | 'loading' | 'ready' | 'error';
  records: HistoryRecord[];
  totalCount: number;
  invalidCount: number;
  error: AppError | null;
}

interface WeatherContextValue {
  latest: LatestState;
  history: HistoryState;
  /** Firebase websocket state; null until known. */
  networkConnected: boolean | null;
  /** Re-create the listeners (and cycle the websocket). */
  reconnect: () => void;
  /** Ask for the history listener; returns a release function. Reference-counted, so only one listener exists. */
  acquireHistory: () => () => void;
}

const INITIAL_LATEST: LatestState = {
  phase: 'connecting',
  reading: null,
  malformedReason: null,
  error: null,
  receivedAt: null,
};

const INITIAL_HISTORY: HistoryState = {
  phase: 'idle',
  records: [],
  totalCount: 0,
  invalidCount: 0,
  error: null,
};

const WeatherContext = createContext<WeatherContextValue | null>(null);

export function WeatherProvider({ children }: { children: ReactNode }) {
  const [latest, setLatest] = useState<LatestState>(INITIAL_LATEST);
  const [history, setHistory] = useState<HistoryState>(INITIAL_HISTORY);
  const [networkConnected, setNetworkConnected] = useState<boolean | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [historyWanted, setHistoryWanted] = useState(false);
  const consumers = useRef(0);

  // One listener for weatherStation/latest, re-created only when `epoch` changes.
  useEffect(() => {
    const unsubscribe = subscribeLatest({
      onSnapshot: (value) => {
        const parsed = parseLatest(value);
        setLatest({
          phase: 'ready',
          reading: parsed.kind === 'ok' ? parsed.reading : null,
          malformedReason: parsed.kind === 'malformed' ? parsed.reason : null,
          error: null,
          receivedAt: Date.now(),
        });
      },
      onError: (err) => {
        setLatest({
          phase: 'error',
          reading: null,
          malformedReason: null,
          error: classifyFirebaseError(err, DB_PATHS.latest),
          receivedAt: null,
        });
      },
    });
    return unsubscribe;
  }, [epoch]);

  // One listener for the Firebase connection indicator.
  useEffect(() => subscribeConnection(setNetworkConnected), [epoch]);

  // One history listener, active only while at least one component needs it.
  useEffect(() => {
    if (!historyWanted) return;
    const unsubscribe = subscribeHistory({
      onSnapshot: (value) => {
        const parsed = parseHistory(value);
        setHistory({
          phase: 'ready',
          records: parsed.records,
          totalCount: parsed.totalCount,
          invalidCount: parsed.invalidCount,
          error: null,
        });
      },
      onError: (err) => {
        setHistory({ ...INITIAL_HISTORY, phase: 'error', error: classifyFirebaseError(err, DB_PATHS.history) });
      },
    });
    return unsubscribe;
  }, [historyWanted, epoch]);

  const reconnect = useCallback(() => {
    setLatest(INITIAL_LATEST);
    setHistory((h) => (h.phase === 'idle' ? h : { ...INITIAL_HISTORY, phase: 'loading' }));
    cycleConnection();
    setEpoch((e) => e + 1);
  }, []);

  const acquireHistory = useCallback(() => {
    consumers.current += 1;
    setHistory((h) => (h.phase === 'idle' ? { ...h, phase: 'loading' } : h));
    setHistoryWanted(true);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      consumers.current -= 1;
      if (consumers.current <= 0) setHistoryWanted(false);
    };
  }, []);

  const value = useMemo(
    () => ({ latest, history, networkConnected, reconnect, acquireHistory }),
    [latest, history, networkConnected, reconnect, acquireHistory],
  );
  return <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>;
}

export function useWeather(): WeatherContextValue {
  const ctx = useContext(WeatherContext);
  if (!ctx) throw new Error('useWeather must be used inside WeatherProvider');
  return ctx;
}

/** Call from any component that shows historical data. Starts the shared history listener while mounted. */
export function useHistoryConsumer(): void {
  const { acquireHistory } = useWeather();
  useEffect(() => acquireHistory(), [acquireHistory]);
}
