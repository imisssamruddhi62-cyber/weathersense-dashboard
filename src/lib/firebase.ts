import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';

/**
 * Firebase initialisation (modular SDK).
 *
 * Values come from Vite environment variables (VITE_FIREBASE_*). If a variable is unset, or still holds the
 * "your_..." placeholder from .env.example, the identifiers of the existing weather-sanjivani-90fe4 project
 * are used so the app runs out of the box.
 *
 * These are public client settings, NOT credentials. Who may read or write data is decided by the
 * Realtime Database security rules (see database.rules.json). Never add a service account or database
 * secret to this file or to any VITE_* variable.
 */
function fromEnv(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const v = value.trim();
  if (!v || /^your[_-]/i.test(v)) return fallback;
  return v;
}

const env = import.meta.env;

export const firebaseConfig: FirebaseOptions = {
  apiKey: fromEnv(env.VITE_FIREBASE_API_KEY, 'AIzaSyC74n66mrmh08YZjYXH-i_e2cwNgfpU07k'),
  authDomain: fromEnv(env.VITE_FIREBASE_AUTH_DOMAIN, 'weather-sanjivani-90fe4.firebaseapp.com'),
  databaseURL: fromEnv(
    env.VITE_FIREBASE_DATABASE_URL,
    'https://weather-sanjivani-90fe4-default-rtdb.firebaseio.com',
  ),
  projectId: fromEnv(env.VITE_FIREBASE_PROJECT_ID, 'weather-sanjivani-90fe4'),
  storageBucket: fromEnv(env.VITE_FIREBASE_STORAGE_BUCKET, 'weather-sanjivani-90fe4.firebasestorage.app'),
  messagingSenderId: fromEnv(env.VITE_FIREBASE_MESSAGING_SENDER_ID, '81146370152'),
  appId: fromEnv(env.VITE_FIREBASE_APP_ID, '1:81146370152:web:70f0442e0768f6731983dd'),
  measurementId: fromEnv(env.VITE_FIREBASE_MEASUREMENT_ID, 'G-9VFX9NPF9J'),
};

/** Reuse the app on hot reload instead of initialising twice. */
export const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db: Database = getDatabase(app);

/** Realtime Database paths used by the dashboard. */
export const DB_PATHS = {
  latest: 'weatherStation/latest',
  history: 'weatherStation/history',
} as const;
