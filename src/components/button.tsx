// The button: Beautiful UI's look, from its commit `44a274e`, on React Aria Components' button,
// with the variant `danger` of the kit, and the spinner of a button that is working (ADR-0028).

import { cva, type VariantProps } from 'class-variance-authority';
import type { Ref } from 'react';
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import { cn } from './cn';
import { keepFocus } from './keep-focus';
import { Spinner } from './spinner';

const filledShadow = 'shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]';

/**
 * The classes of a button's look, for its `variant` and its `size`: `secondary` and `md` where
 * they are not given. An element that opens something, and is no button, such as the trigger of
 * a popover, takes them to look like one. A button that is disabled takes no pointer, so that
 * React Aria holds no press that a click on it began, and one that works or waits takes it and
 * doesn't answer it, so that a click on it reaches nothing under it (the `components` spec's Design,
 * A button that is disabled).
 */
export const buttonVariants = cva(
  `inline-flex items-center justify-center font-medium select-none
   transition-[transform,background-color,opacity] duration-150 ease-out
   not-data-pending:active:scale-[0.96] disabled:opacity-50 disabled:pointer-events-none
   data-pending:opacity-50
   forced-colors:data-pending:text-[GrayText]
   forced-colors:border forced-colors:border-[ButtonBorder]`,
  {
    variants: {
      variant: {
        // The one filled action of a view.
        primary: `bg-ink text-canvas not-data-pending:hover:opacity-90 dark:bg-ink dark:text-canvas ${filledShadow}`,
        secondary: 'bg-surface text-ink shadow-btn not-data-pending:hover:bg-inset aria-expanded:bg-hover',
        ghost: 'bg-hover-2 text-ink not-data-pending:hover:bg-line-strong',
        // The filled colors' words are `canvas` in the dark theme, where white on the fill reaches
        // less than the contrast of 4.5:1 that UI-11 asks (the components' spec, Design).
        accent: `bg-accent text-white dark:text-canvas not-data-pending:hover:bg-accent-ink ${filledShadow}`,
        success: `bg-green text-white dark:text-canvas not-data-pending:hover:brightness-95 ${filledShadow}`,
        // The one action of a confirmation that destroys something for good.
        danger: `bg-red text-white dark:text-canvas not-data-pending:hover:opacity-90 ${filledShadow}`,
        // Transparent until the pointer is over it, for a row of actions.
        quiet: 'text-ink not-data-pending:hover:bg-hover',
      },
      size: {
        xs: 'h-7 rounded-full px-2.5 text-[12px] font-normal leading-none gap-1',
        sm: 'h-[27px] px-3 text-[13px] leading-none rounded-full gap-1.5',
        md: 'px-4 py-[9px] text-sm leading-none rounded-full gap-2',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

/**
 * What a button takes: the properties of React Aria Components' button, and its look's.
 */
export interface ButtonProps extends Omit<AriaButtonProps, 'className'>, VariantProps<typeof buttonVariants> {
  /** Classes that the button's own give way to where they set the same property (`cn`). */
  readonly className?: string;
  /** Whether the button waits, as after too many requests: until then, it takes no press. */
  readonly isWaiting?: boolean;
  /** The button's element, as where a screen gives it focus. */
  readonly ref?: Ref<HTMLButtonElement>;
}

/**
 * A button: `onPress` runs once for each press of it, by a pointer, by Enter or by Space, and
 * not while `isDisabled` holds (COMPONENTS-001, COMPONENTS-002). While `isPending` holds, it is
 * working: it shows the spinner before its words, with the look of a button that is disabled, and
 * takes no press, but keeps the focus that it has, also where it is clicked, and a screen reader
 * hears it by its words alone (COMPONENTS-032). While `isWaiting` holds, it is as while it works, with no spinner
 * (COMPONENTS-040).
 */
export function Button({
  variant,
  size,
  className,
  isPending = false,
  isWaiting = false,
  children,
  ...props
}: ButtonProps) {
  const takesNoPress = isPending || isWaiting;
  return (
    <AriaButton
      className={cn(buttonVariants({ variant, size }), className)}
      isPending={takesNoPress}
      {...props}
      {...(takesNoPress ? { onMouseDown: keepFocus } : {})}
    >
      {(values) => (
        <>
          {/* A screen reader hears the button by its words, and React Aria's `aria-disabled` says that it takes no press. */}
          {isPending ? <Spinner aria-hidden size="sm" color="current" /> : null}
          {typeof children === 'function' ? children(values) : children}
        </>
      )}
    </AriaButton>
  );
}
