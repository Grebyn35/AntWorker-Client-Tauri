// The switch: Beautiful UI's, from its commit `44a274e`, with the knob that the kit gives it while
// it is on (ADR-0028).

import { cn } from './cn';

/** What a switch takes: whether it is on, what it calls when it flips, and its accessible name. */
export interface SwitchProps {
  readonly checked: boolean;
  /** Called with the state that the switch flips to. */
  readonly onChange: (checked: boolean) => void;
  readonly label?: string;
}

/**
 * An on/off switch, for a setting that takes effect at once: a click flips it, and so does
 * Space while it has focus (COMPONENTS-020). Its knob is white while it is off, and `canvas`
 * while it is on, so that it shows on the track of `ink`, which is light in the dark theme.
 */
export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200',
        'forced-colors:border forced-colors:border-[ButtonText]',
        // Off, the track takes `edge`, which reaches 3:1 on what it stands on (ADR-0030).
        checked ? 'bg-ink forced-colors:border-[Highlight] forced-colors:bg-[Highlight]' : 'bg-edge',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 size-5 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.2)]',
          'transition-transform duration-200',
          checked ? 'bg-canvas forced-colors:bg-[HighlightText]' : 'bg-white forced-colors:bg-[ButtonText]',
        )}
        style={{
          transform: checked ? 'translateX(16px)' : 'translateX(0)',
          transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      />
    </button>
  );
}
