// The button that copies a value that an area offers, such as a key that a person enters in an
// app of their own, which says so in place for a while, as `Dlg-12-Failures-and-answers.dc.html`
// draws the buttons that copy (UI-05).

import { useEffect, useMemo } from 'react';
import { Button, type ButtonProps } from '../components';
import { Copied, CopyWords } from './toasts';

/**
 * What the button takes: the value that it copies, whether it is a secret, its words, the title
 * of a copy that failed, and its look.
 */
export interface CopyButtonProps extends Pick<ButtonProps, 'variant' | 'size'> {
  /** The value that a press copies. */
  readonly value: string;
  /**
   * Whether the value is a secret, such as a key or a recovery code, which the shell copies so
   * that the clipboard is emptied of it later (SHELL-071).
   */
  readonly secret?: boolean;
  /** The button's words, which name what it copies. */
  readonly children: string;
  /** The title of the toast of a copy that failed, which names what was tried in the button's words. */
  readonly failedTitle: string;
}

/**
 * The button whose press asks the shell to copy `value`, as a secret where `secret` is true, which
 * then says `Copied` for a while, and where the copy fails, stays as it was beside the toast of
 * `failedTitle` (SHELL-068).
 */
export function CopyButton({
  value,
  secret = false,
  children,
  failedTitle,
  variant = 'secondary',
  size,
}: CopyButtonProps) {
  const copied = useMemo(() => new Copied(value, failedTitle, secret), [value, failedTitle, secret]);
  useEffect(() => () => copied.end(), [copied]);
  return (
    <Button variant={variant} size={size} onPress={copied.press}>
      <CopyWords copied={copied} words={children} />
    </Button>
  );
}
