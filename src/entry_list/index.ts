// The `entry_list` area: the page of an audit log's entries, which `workspaces` draws of a workspace's log
// (ADR-0078). An area gives it the read of its log, what it says of each action, who did what, where its log
// says so, and its words, and the page does the rest.
//
// This is the area's index file (ARCH-10).

export { type LoggedActions, useEntries } from './entries';
export { Choice, ChosenFoot, Filter, type Going, SearchChoices } from './filters';
export { EntriesPage } from './page';
