import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';

/** Re-renders whenever the Dexie query result changes (local edits or incoming cloud sync). */
export function useLive<T>(querier: () => Promise<T> | T, initial: T): T {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const sub = liveQuery(querier).subscribe({ next: setValue, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}
