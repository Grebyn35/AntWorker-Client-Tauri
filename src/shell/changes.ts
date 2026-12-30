// The changes of a thing of the API's that a page began, which are held where the thing is, so that a
// page that comes back while one is under way shows that it is.

import { useCallback, useMemo, useState } from 'react';

/** The changes that are under way, by the name that the page gives each. */
export interface Changes {
  readonly changing: ReadonlySet<string>;
  /** Has the change `name` be under way until what `begins` gives has ended. */
  readonly change: (name: string, begins: () => Promise<void>) => void;
}

/** The changes that are under way, which what calls this holds while it is drawn. */
export function useChanges(): Changes {
  const [changing, setChanging] = useState<ReadonlySet<string>>(new Set());
  const change = useCallback((name: string, begins: () => Promise<void>): void => {
    setChanging((before) => new Set(before).add(name));
    void begins().finally(() =>
      setChanging((before) => new Set([...before].filter((underWay) => underWay !== name))),
    );
  }, []);
  return useMemo(() => ({ changing, change }), [changing, change]);
}
