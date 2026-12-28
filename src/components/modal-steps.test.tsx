import { screen } from '@testing-library/dom';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { moveClock, personWithClock } from '../../tests/window/clock';
import { draw } from '../../tests/window/draw';
import { giveSystemTheme, reduceMotion } from '../../tests/window/system';
import { Button, Input, Modal } from './index';

/** What a press of the button of the first step calls. */
const did = vi.fn();

/** A dialog of two steps, each with a field and with a button that goes to the other. */
function Steps() {
  const [step, setStep] = useState<'first' | 'second'>('first');
  return (
    <Modal.Backdrop isOpen={true}>
      <Modal.Container>
        <Modal.Dialog aria-label="Steps">
          <Modal.Steps step={step}>
            {(step) => (
              <>
                <Input aria-label={`Words of the ${step}`} />
                <Button
                  onPress={() => {
                    did(step);
                    setStep(step === 'first' ? 'second' : 'first');
                  }}
                >
                  Leave the {step}
                </Button>
              </>
            )}
          </Modal.Steps>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** The field of the step `step`, or `null` where another shows. */
const fieldOf = (step: string): HTMLInputElement | null =>
  screen.queryByRole('textbox', { name: `Words of the ${step}` });

const leaves = (step: string): HTMLElement => screen.getByRole('button', { name: `Leave the ${step}` });

test('components_053_the_step_before_stays_for_140_ms_and_takes_no_press_and_the_next_then_takes_its_place', async () => {
  giveSystemTheme(window, false);
  did.mockClear();
  const person = personWithClock();
  draw(<Steps />);
  await person.type(fieldOf('first') as HTMLElement, 'typed');

  await person.click(leaves('first'));

  await person.click(leaves('first'));
  leaves('first').focus();
  await person.keyboard('{Enter}');
  expect(did.mock.calls).toEqual([['first']]);
  moveClock(139);
  expect(fieldOf('first')?.value).toBe('typed');
  expect(fieldOf('second')).toBeNull();
  moveClock(1);
  expect(fieldOf('first')).toBeNull();
  expect(fieldOf('second')?.value).toBe('');
  await person.click(leaves('second'));
  moveClock(140);
  // Drawn anew, it holds nothing of what was typed in it before.
  expect(fieldOf('first')?.value).toBe('');
});

test('components_053_while_the_system_reduces_motion_the_next_step_shows_at_once', async () => {
  giveSystemTheme(window, false);
  reduceMotion();
  const person = personWithClock();
  draw(<Steps />);

  await person.click(leaves('first'));

  expect(fieldOf('first')).toBeNull();
  expect(fieldOf('second')).not.toBeNull();
});
