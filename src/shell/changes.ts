// The changes of a thing of the API's that a page began, which are held by what outlives the page, so that a
// page that comes back while one is under way shows that it is.

import { useCallback, useMemo, useState } from 'react';

/** The changes that are under way, by the name that the page gives each. */
export interface Changes {
  readonly changing: ReadonlySet<string>;
  /** Has the change `name` be under way until what `begins` gives has ended. */
  readonly change: (name: string, begins: () => Promise<void>) => void;
  /** Has the change `name` be under way until what `does` gives has ended, and ends as that does. */
  readonly during: <Given>(name: string, does: () => Promise<Given>) => Promise<Given>;
}

/** The changes that are under way, which what calls this holds while it is drawn. */
export function useChanges(): Changes {
  const [changing, setChanging] = useState<ReadonlySet<string>>(new Set());
  const during = useCallback(<Given>(name: string, does: () => Promise<Given>): Promise<Given> => {
    setChanging((before) => new Set(before).add(name));
    return does().finally(() =>
      setChanging((before) => new Set([...before].filter((underWay) => underWay !== name))),
    );
  }, []);
  const change = useCallback(
    (name: string, begins: () => Promise<void>) => void during(name, begins),
    [during],
  );
  return useMemo(() => ({ changing, change, during }), [changing, change, during]);
}
