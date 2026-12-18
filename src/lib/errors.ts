/**
 * Converts raw Firebase errors into short, actionable messages.
 * Stack traces, credentials and raw error text are never shown to the user.
 */
export interface AppError {
  kind: 'permission' | 'network' | 'unknown';
  title: string;
  detail: string;
  /** Troubleshooting steps shown to the user. */
  steps: string[];
  /** Short technical code, safe to display. */
  code: string;
  path: string;
}

function readText(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as { code?: unknown; message?: unknown };
    return `${typeof e.code === 'string' ? e.code : ''} ${typeof e.message === 'string' ? e.message : ''}`.toLowerCase();
  }
  return typeof err === 'string' ? err.toLowerCase() : '';
}

export function classifyFirebaseError(err: unknown, path: string): AppError {
  const text = readText(err);

  if (text.includes('permission_denied') || text.includes('permission-denied') || text.includes('401')) {
    return {
      kind: 'permission',
      code: 'PERMISSION_DENIED',
      path,
      title: 'Firebase denied read access',
      detail: `The Realtime Database security rules do not allow this app to read /${path}.`,
      steps: [
        'Open Firebase console → Build → Realtime Database → Rules.',
        'Allow read access to weatherStation (public read-only, or authenticated read). See database.rules.json and the README.',
        'Keep write access restricted to your ESP32 account. Do not set ".read": true and ".write": true on the whole database.',
        'Publish the rules, then press Retry.',
      ],
    };
  }

  if (text.includes('network') || text.includes('unavailable') || text.includes('timeout') || text.includes('disconnected')) {
    return {
      kind: 'network',
      code: 'NETWORK_ERROR',
      path,
      title: 'Cannot reach Firebase',
      detail: 'The browser could not reach the Realtime Database.',
      steps: [
        'Check your internet connection and any firewall or content blocker.',
        'Confirm the databaseURL in your environment variables matches the one in Firebase console.',
        'Press Retry.',
      ],
    };
  }

  return {
    kind: 'unknown',
    code: 'UNKNOWN',
    path,
    title: 'Unexpected Firebase error',
    detail: `The listener for /${path} stopped unexpectedly.`,
    steps: [
      'Press Retry.',
      'Confirm the Realtime Database exists and the databaseURL is correct.',
      'Check the browser console for details.',
    ],
  };
}
