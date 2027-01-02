// The change that a person makes of an item of a list from its row, which the API takes for the version that it
// was made over alone (ARCH-13, UI-06).

import type { SendFailure } from './bridge';
import type { ListAsks } from './list';
import type { LiveList } from './live_rows';
import { ifMatch, isOutdated } from './version';

/** What an area gives of a change of one item of its list. Each request rejects with a {@link SendFailure}. */
interface RowChange<Item> {
  /** Reads the item, with its `ETag` where the API gives one. */
  readonly read: () => Promise<{ readonly body: Item; readonly etag?: string | undefined }>;
  /** Whether the item, as it was read, still holds what its row showed as the person chose. */
  readonly isAsShown: (now: Item) => boolean;
  /** Sends the change, against the version that was read, and gives the item that the API answers. */
  readonly change: (version: ReturnType<typeof ifMatch>) => Promise<{ readonly body: Item }>;
}

/**
 * Has the item `id` of the list that `live` is of changed, as the person chose in its row, where it still holds
 * what the row showed. A row shows an item with no version of it, so the item is read first, and what was read is
 * the version that the change is sent against. Where it holds something else by then, or comes to before the
 * change, nothing is changed, and the row shows what it holds now. Rejects with the {@link SendFailure} of a
 * request that failed otherwise, after which the row has gone where that says that there is no such item.
 */
export async function changeRow<Item, Asks extends ListAsks>(
  live: LiveList<Item, Asks>['live'],
  id: string,
  { read, isAsShown, change }: RowChange<Item>,
): Promise<void> {
  let at = live.sends();
  try {
    const { body: now, etag } = await read();
    live.answered(now, at);
    if (isAsShown(now)) {
      at = live.sends();
      live.answered((await change(ifMatch(etag))).body, at);
    }
  } catch (caught) {
    const failure = caught as SendFailure;
    if (isOutdated(failure)) {
      live.changed(id, false);
    } else {
      live.failed(id, failure, at);
      throw failure;
    }
  }
}
