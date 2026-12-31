// The `entry_list` area's words (UI-03): those of `App-07-Audit-log.dc.html`,
// `App-08-Audit-log-states.dc.html`, `Acct-11-Activity.dc.html`, `Acct-12-Activity-states.dc.html` and
// `Dlg-10-Filters.dc.html`, and those of what the boards draw with no words, as the spec's Design says.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    loading: 'Loading',
    when: 'When',
    what: 'What',
    from: 'From',
    details: 'Details',
    showEverything: 'Show everything this entry holds',
    showDetails: 'Show details',
    hideDetails: 'Hide details',
    action: 'Action',
    recorded: 'Recorded',
    traceId: 'Trace ID',
    copy: 'Copy',
    couldntCopy: "Couldn't copy the trace ID",
    allActions: 'All actions',
    someActions: (count: number) => (count === 1 ? '1 action' : `${count} actions`),
    actions: 'Actions',
    searchActions: 'Search actions',
    noActionsMatch: (words: string) => `No actions match “${words}”.`,
    chosen: (count: number) => `${count} chosen`,
    clear: 'Clear',
    anyTime: 'Any time',
    today: 'Today',
    lastSeven: 'Last 7 days',
    lastThirty: 'Last 30 days',
    betweenDays: 'Between two days',
    fromDay: (day: string) => `From ${day}`,
    untilDay: (day: string) => `Until ${day}`,
    fromTo: (from: string, to: string) => `${from} – ${to}`,
    to: 'To',
    nothingMatches: 'Nothing matches these filters',
    tryFewer: 'Try fewer filters, or a longer time span.',
    clearFilters: 'Clear filters',
    desktopApp: 'Desktop app',
    onSystem: (program: string, system: string) => `${program}, ${system}`,
    beside: (address: string, client: string) => `${address} · ${client}`,
  },
});
