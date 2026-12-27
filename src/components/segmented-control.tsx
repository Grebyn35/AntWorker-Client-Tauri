// The segmented control: Beautiful UI's, from its commit `44a274e`, with the keys ← and → of
// `Desk-02-Keyboard.dc.html` (ADR-0028).

import { type KeyboardEvent, useEffect, useRef } from 'react';
import { cn } from './cn';

/**
 * What a segmented control takes: its options, the one chosen, what it calls, its classes, and
 * whether it takes focus.
 */
export interface SegmentedControlProps<T extends string = string> {
  readonly options: readonly T[];
  readonly value: T;
  /** Called with the option that the person chooses. */
  readonly onChange: (value: T) => void;
  /** Classes that the control's own give way to where they set the same property (`cn`). */
  readonly className?: string;
  /** Whether the chosen option takes focus as the control is drawn: it doesn't where this is not given. */
  readonly autoFocus?: boolean;
}

/** How many options `key` moves by: → to the next, ← to the one before, and any other key none. */
function stepOf(key: string): number {
  return key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
}

/**
 * A choice of one of a few short options, whose chosen one slides under it. A click chooses an
 * option, and → and ← move to the next option and to the one before, round from the last to the
 * first and back, and choose it (COMPONENTS-021). The options are each as wide as the others, also
 * where the control is too narrow for their words' padding, so that the mark, whose width is one
 * option's share of the control, stands on the chosen one (COMPONENTS-045).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  autoFocus = false,
}: SegmentedControlProps<T>) {
  const index = options.indexOf(value);
  // The chosen option takes focus once, as the control is drawn, where `autoFocus` asks for it.
  const chosen = useRef<HTMLButtonElement>(null);
  const focuses = useRef(autoFocus);
  useEffect(() => {
    if (focuses.current) {
      chosen.current?.focus();
    }
  }, []);
  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = stepOf(event.key);
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const from = event.target instanceof HTMLButtonElement ? tabs.indexOf(event.target) : -1;
    if (step === 0 || from === -1) {
      return;
    }
    // WebKitGTK and Chromium scroll a page that is wider than the window at these keys.
    event.preventDefault();
    const to = (from + step + tabs.length) % tabs.length;
    tabs[to]?.focus();
    const chosen = options[to];
    if (chosen !== undefined) {
      onChange(chosen);
    }
  };
  return (
    <div
      className={cn(
        'relative inline-grid h-8 select-none rounded-full bg-line/60 p-0.5',
        'forced-colors:border forced-colors:border-[ButtonBorder]',
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="tablist"
      onKeyDown={move}
    >
      <span
        aria-hidden={true}
        className="absolute inset-y-0.5 rounded-full bg-surface shadow-hairline [--shadow-hairline:0_0_0_1px_var(--edge)] transition-transform duration-200 forced-colors:bg-[Highlight]"
        style={{
          width: `calc((100% - 4px) / ${options.length})`,
          left: 2,
          transform: `translateX(${index * 100}%)`,
          transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      />
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="tab"
          aria-selected={option === value}
          ref={option === value ? chosen : undefined}
          onClick={() => onChange(option)}
          className={cn(
            'relative z-10 flex items-center justify-center rounded-full px-3 text-[13px] font-medium transition-colors duration-150',
            option === value
              ? 'text-ink forced-color-adjust-none forced-colors:text-[HighlightText]'
              : 'text-ink-3 hover:text-ink-2',
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
