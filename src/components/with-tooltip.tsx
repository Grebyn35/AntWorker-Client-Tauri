// The tooltip that a component gives a control that it draws, such as an item of the sidebar on
// its rail and a button that scrolls a row of tabs (UI-10).

import { Tooltip } from '@heroui/react';
import type { ComponentProps } from 'react';
import { Focusable } from 'react-aria-components';

/**
 * `control` with HeroUI's tooltip of `words` at its `placement`, which shows at once when keyboard
 * focus reaches it, and after a moment under the pointer, or with none, where `words` is
 * `undefined`. The control keeps its own `tabIndex`.
 */
export function WithTooltip({
  words,
  placement,
  children,
}: {
  readonly words: string | undefined;
  readonly placement: 'right' | 'top';
  readonly children: ComponentProps<typeof Focusable>['children'];
}) {
  return (
    <Tooltip isDisabled={words === undefined}>
      <Focusable>{children}</Focusable>
      <Tooltip.Content placement={placement}>{words}</Tooltip.Content>
    </Tooltip>
  );
}
