import { useCallback, useEffect, useState } from 'react';

export type AsyncState<T> =
  | { status: 'idle' | 'loading'; data?: undefined; error?: undefined }
  | { status: 'ready'; data: T; error?: undefined }
  | { status: 'error'; data?: undefined; error: Error };

/** Runs `fn` whenever `key` changes. A null key means "nothing to load". */
export function useAsync<T>(key: string | null, fn: () => Promise<T>): AsyncState<T> & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ tag: string; data?: T; error?: Error } | null>(null);
  const tag = key === null ? null : `${key}#${attempt}`;

  useEffect(() => {
    if (tag === null) return;
    let live = true;
    fn().then(
      (data) => live && setSettled({ tag, data }),
      (error: unknown) => live && setSettled({ tag, error: error instanceof Error ? error : new Error(String(error)) }),
    );
    return () => {
      live = false;
    };
    // fn is expected to be derived from key; rerunning on its identity would loop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  if (tag === null) return { status: 'idle', retry };
  if (settled?.tag !== tag) return { status: 'loading', retry };
  if (settled.error) return { status: 'error', error: settled.error, retry };
  return { status: 'ready', data: settled.data as T, retry };
}
