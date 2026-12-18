import {
  goOffline,
  goOnline,
  limitToLast,
  onValue,
  orderByKey,
  query,
  ref,
  type Unsubscribe,
} from 'firebase/database';
import { DB_PATHS, db } from '@/lib/firebase';

/** Maximum number of newest history records fetched (VITE_HISTORY_LIMIT, 100-20000). */
function readHistoryLimit(): number {
  const n = Number(import.meta.env.VITE_HISTORY_LIMIT);
  if (!Number.isFinite(n) || n <= 0) return 3000;
  return Math.min(20_000, Math.max(100, Math.floor(n)));
}
export const HISTORY_LIMIT = readHistoryLimit();

interface Handlers {
  onSnapshot: (value: unknown) => void;
  onError: (error: unknown) => void;
}

/** Live listener for weatherStation/latest. Returns the unsubscribe function. */
export function subscribeLatest({ onSnapshot, onError }: Handlers): Unsubscribe {
  return onValue(
    ref(db, DB_PATHS.latest),
    (snap) => onSnapshot(snap.val()),
    (err) => onError(err),
  );
}

/**
 * Live listener for the newest HISTORY_LIMIT records of weatherStation/history.
 * Push keys and 10/13-digit numeric keys both sort chronologically by key.
 */
export function subscribeHistory({ onSnapshot, onError }: Handlers): Unsubscribe {
  const q = query(ref(db, DB_PATHS.history), orderByKey(), limitToLast(HISTORY_LIMIT));
  return onValue(
    q,
    (snap) => onSnapshot(snap.val()),
    (err) => onError(err),
  );
}

/** Firebase's own websocket connection state (not the same as "ESP32 is online"). */
export function subscribeConnection(cb: (connected: boolean) => void): Unsubscribe {
  return onValue(
    ref(db, '.info/connected'),
    (snap) => cb(snap.val() === true),
    () => cb(false),
  );
}

/** Force the websocket to reconnect. Listeners are re-created by the caller. */
export function cycleConnection(): void {
  goOffline(db);
  goOnline(db);
}
