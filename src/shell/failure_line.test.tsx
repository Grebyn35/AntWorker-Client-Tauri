import { screen, within } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible, expectRightUnder } from '../../tests/window/page';
import {
  expectCopyReferenceToCopy,
  expectFailedCopyOfTheReference,
  expectTheValueDrawnLastToBeCopied,
  OTHER_TRACE_ID,
  REFERENCE,
} from '../../tests/window/reference';
import { REFUSED, removeStandInShell } from '../../tests/window/shell';
import { Button, Modal } from '../components';
import { FailureLine, type LineFailure, Toasts } from './index';

afterEach(removeStandInShell);

/** What a control of a dialog tried, in its words, as `Dlg-12-Failures-and-answers.dc.html`'s line says it. */
const TITLE = "Couldn't send the invitation";

/** An open dialog that holds the line of `failure` above its buttons, beside the region of the toasts. */
function lineIn(failure: LineFailure) {
  return (
    <>
      <Modal.Backdrop isOpen>
        <Modal.Container>
          <Modal.Dialog>
            <Modal.Header>
              <Modal.Heading>Invite someone to Acme</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <FailureLine title={TITLE} failure={failure} />
            </Modal.Body>
            <Modal.Footer>
              <Button variant="primary">Send invitation</Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
      <Toasts />
    </>
  );
}

/** Draws {@link lineIn} of `failure`. */
function shown(failure: LineFailure) {
  return draw(lineIn(failure));
}

/** The dialog that holds the line. */
const dialog = () => screen.getByRole('dialog', { name: 'Invite someone to Acme' });

test('shell_066_a_refusal_shows_its_line_as_an_alert_with_the_trace_reference_and_copy_reference_under_it', async () => {
  shown(REFUSED);

  const line = within(dialog()).getByRole('alert');
  expect(line.textContent).toBe(`Couldn't send the invitation. Try again, or quote reference ${REFERENCE}.`);
  expectRightUnder(within(dialog()).getByRole('button', { name: 'Copy reference' }), line);
  await expectAccessible(dialog());
});

test('shell_066_an_answer_that_the_copy_doesnt_document_shows_its_line_with_no_reference_and_no_button', async () => {
  shown({ kind: 'undocumented' });

  const line = within(dialog()).getByRole('alert');
  expect(line.textContent).toBe("Couldn't send the invitation. Try again.");
  expect(within(dialog()).queryByRole('button', { name: 'Copy reference' })).toBeNull();
  await expectAccessible(dialog());
});

test('shell_066_a_request_answered_as_a_feature_turned_off_shows_its_line_that_says_it_is_no_longer_available_with_no_button', async () => {
  shown({ kind: 'answered', code: 'request.feature_disabled' });

  const line = within(dialog()).getByRole('alert');
  expect(line.textContent).toBe("Couldn't send the invitation. This is no longer available.");
  expect(within(dialog()).queryByRole('button', { name: 'Copy reference' })).toBeNull();
  await expectAccessible(dialog());
});

test('shell_066_a_request_answered_with_another_code_shows_no_line', () => {
  shown({ kind: 'answered', code: 'request.unauthenticated' });

  expect(within(dialog()).queryByRole('alert')).toBeNull();
  expect(within(dialog()).queryByText(/Couldn't send the invitation/)).toBeNull();
});

test('shell_066_copy_reference_copies_the_whole_trace_id_and_says_copied_for_2_seconds', async () => {
  await expectCopyReferenceToCopy(() => shown(REFUSED), dialog);
});

test('shell_066_a_line_drawn_again_with_another_refusal_copies_that_refusals_trace_id', async () => {
  await expectTheValueDrawnLastToBeCopied(
    lineIn,
    REFUSED,
    { ...REFUSED, trace_id: OTHER_TRACE_ID },
    'Copy reference',
    OTHER_TRACE_ID,
  );
});

test('shell_066_a_copy_that_fails_leaves_the_button_as_it_was_and_shows_a_toast_that_says_so', async () => {
  await expectFailedCopyOfTheReference(() => shown(REFUSED), dialog);
});
