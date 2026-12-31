import { expect, test } from 'vitest';
import { type Json, objectOf, ofTheCopy } from '../../tests/window/contract';
import { ACTIONS } from './logged_actions';

/** What the copy of the contract says of an action of an audit log: `<name>`: what it means. It is recorded in <logs>. */
const DESCRIPTION = /^`([^`]+)`: ([\s\S]+?) It is recorded in ([^.]+)\./;

/** The schema of the copy that `value`, a reference to one, names. */
const named = (value: Json | undefined): ReturnType<typeof objectOf> =>
  objectOf(ofTheCopy(String(objectOf(value)?.$ref)));

/** The items of `value`, a list of the copy. */
const items = (value: Json | undefined): readonly Json[] => (Array.isArray(value) ? value : []);

/** The actions that the copy says are recorded in a workspace's log, each with what it means and the fields of its details. */
function actionsInTheCopy(): Map<string, { readonly means: string; readonly fields: string[] }> {
  const entries = items(objectOf(ofTheCopy('#/components/schemas/AuditEntry'))?.oneOf);
  const actions = new Map<string, { readonly means: string; readonly fields: string[] }>();
  for (const schema of entries.map(named)) {
    const [, name, means, logs] = DESCRIPTION.exec(String(schema?.description)) ?? [];
    if (name !== undefined && means !== undefined && logs?.includes("a workspace's log") === true) {
      const own = objectOf(objectOf(items(schema?.allOf)[1])?.properties);
      const details = objectOf(named(own?.details)?.properties);
      actions.set(name, { means, fields: Object.keys(details ?? {}).sort() });
    }
  }
  return actions;
}

test('workspaces_055_the_area_has_the_contracts_own_words_of_each_action_of_a_workspaces_log_and_of_no_other', () => {
  const ofTheContract = actionsInTheCopy();

  const held = new Map(
    Object.entries(ACTIONS).map(([name, { means, details }]) => [
      name,
      { means, fields: Object.keys(details).sort() },
    ]),
  );

  expect([...held.keys()].sort()).toEqual([...ofTheContract.keys()].sort());
  expect(Object.fromEntries(held)).toEqual(Object.fromEntries(ofTheContract));
});

test('workspaces_055_each_action_has_its_words_in_the_filter', () => {
  expect(Object.values(ACTIONS).map(({ filter }) => filter)).toEqual([
    "Changed a member's role",
    'Removed a member',
    'A member left',
    'Invited someone',
    'Renewed an invitation',
    "Changed an invitation's role",
    'Sent an invitation again',
    'Cancelled an invitation',
    'Accepted an invitation',
    'Declined an invitation',
    'Uploaded a file',
    'Deleted a file',
    'Created the workspace',
    'Renamed the workspace',
    'Changed the picture',
    'Removed the picture',
    'Transferred ownership',
    'Asked for something they may not do',
  ]);
});
