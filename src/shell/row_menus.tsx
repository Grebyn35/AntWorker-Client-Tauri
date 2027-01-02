// The two menus of a row of a list, which each list that has one draws alike, as `Desk-03-Built-from.dc.html`
// has them built: the one of what the person may do with the row's item, on a button of three dots, and the one
// by which they give the item another value of a few, on a button of that value's words.

import { type ReactNode, useState } from 'react';
import { buttonVariants, Dropdown, type IconName, Icons, Label, Spinner, Tooltip } from '../components';
import { type LostFocus, useGivesFocusOn, useLosesFocus } from './focus';
import { useChangingText } from './list_parts';

/** What a menu of a row takes of the list that draws it. */
export interface RowMenuFocus {
  /** Gives focus to the list's first control, as the menu goes while it is open, with its row or without it. */
  readonly giveFocus: () => void;
  /** What holds the focus that the menu's button takes with it as it goes. */
  readonly focus: LostFocus;
}

/** What each of the two menus takes. */
interface MenuProps extends RowMenuFocus {
  /** The name of the menu's button, which says of which item it is. */
  readonly label: string;
  /** Whether the button takes no press, as while what they chose in the row's other menu is under way. */
  readonly isDisabled?: boolean;
}

/** Whether a menu of a row is open, with its button. The focus of either goes on as it goes (UI-10). */
function useMenu({ giveFocus, focus }: RowMenuFocus) {
  const button = useLosesFocus(focus);
  const [isOpen, onOpenChange] = useState(false);
  useGivesFocusOn(isOpen, button, giveFocus);
  return { button, isOpen, onOpenChange };
}

/** One thing that the person may do with the item of a row. */
export interface RowAction {
  readonly icon: IconName;
  /** What the menu's row says, which no other of the menu does. */
  readonly words: string;
  /** Whether it takes something away, which has its row in red, after a line where others stand over it. */
  readonly takesAway: boolean;
  /** Does it, by the menu's button, to which what it opens gives the focus back. */
  readonly act: (button: Element | null) => void;
}

/** What the menu of a row's actions takes. */
interface RowMenuProps extends MenuProps {
  /** The words of the button's tooltip. */
  readonly tooltip: string;
  /** Whether what the person chose in the menu is under way, which its button then shows. */
  readonly isPending?: boolean;
  /** What the person may do, in the menu's order, of which the last alone may take something away. */
  readonly actions: readonly RowAction[];
}

/** The menu of `actions`, what the person may do with the item of a row, or nothing where they may do nothing with it. */
export function RowMenu(props: RowMenuProps) {
  return props.actions.length === 0 ? null : <ActionsMenu {...props} />;
}

/** The menu of a row of which the person may do something. */
function ActionsMenu({
  label,
  tooltip,
  actions,
  isPending = false,
  isDisabled = false,
  ...menu
}: RowMenuProps) {
  const { button, isOpen, onOpenChange } = useMenu(menu);
  // In one list, so that the last row, which may hold the focus, stays as it is where its line goes with the others.
  const rows = actions.flatMap(({ icon, words, takesAway, act }, at) => {
    const Shown = Icons[icon];
    const row = (
      <Dropdown.Item
        key={words}
        textValue={words}
        {...(takesAway ? { variant: 'danger' } : {})}
        onAction={() => act(button.current)}
      >
        <Shown />
        <Label>{words}</Label>
      </Dropdown.Item>
    );
    return takesAway && at > 0 ? [<Dropdown.Separator key="line" />, row] : [row];
  });
  return (
    <Dropdown isOpen={isOpen} onOpenChange={onOpenChange}>
      <Tooltip>
        <Dropdown.Trigger
          ref={button}
          className={buttonVariants({ variant: 'quiet', size: 'sm' })}
          aria-label={label}
          isPending={isPending}
          isDisabled={isDisabled}
        >
          {isPending ? <Spinner aria-hidden size="sm" color="current" /> : <Icons.MoreHoriz />}
        </Dropdown.Trigger>
        <Tooltip.Content>{tooltip}</Tooltip.Content>
      </Tooltip>
      <Dropdown.Popover placement="bottom end">
        {/* The button that opens it names it. */}
        <Dropdown.Menu>{rows}</Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

/** What a value of a row takes. */
interface RowValueProps<Value extends string> extends MenuProps {
  /** The value that the item holds. */
  readonly value: Value;
  /** The values that the person may give it, in the menu's order, or none where they may give it no other. */
  readonly values: readonly Value[];
  /** The words of each value. */
  readonly words: Readonly<Record<Value, string>>;
  /** Takes another value that the person chose. */
  readonly onChoose: (value: Value) => void;
  /** Whether such a choice is under way, which the button then shows. */
  readonly isPending: boolean;
}

/** A value of a row's item, by its words, which fade in as they change, on the button of a menu where the person may give the item another. */
export function RowValue<Value extends string>(props: RowValueProps<Value>) {
  const hasMenu = props.values.length > 0;
  const text = useChangingText(props.words[props.value], hasMenu);
  return hasMenu ? <ValueMenu {...props} text={text} /> : text;
}

/** The menu of the values that the person may give the item of a row, of which the one that it holds is ticked, on a button of `text`, the words of that one. */
function ValueMenu<Value extends string>({
  label,
  text,
  value,
  values,
  words,
  onChoose,
  isPending,
  isDisabled = false,
  ...menu
}: RowValueProps<Value> & { readonly text: ReactNode }) {
  const { button, isOpen, onOpenChange } = useMenu(menu);
  return (
    <Dropdown isOpen={isOpen} onOpenChange={onOpenChange}>
      <Dropdown.Trigger
        ref={button}
        // The words of a value never break in their middle, where a cell's may.
        className={`${buttonVariants({ variant: 'quiet', size: 'sm' })} -ml-3 whitespace-nowrap [overflow-wrap:normal]`}
        aria-label={label}
        isPending={isPending}
        isDisabled={isDisabled}
      >
        {text}
        {isPending ? (
          <Spinner aria-hidden size="sm" color="current" />
        ) : (
          <Icons.NavArrowDown width={14} height={14} />
        )}
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom start">
        <Dropdown.Menu
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[value]}
          onAction={(key) => {
            const chosen = values.find((each) => each === key);
            if (chosen !== undefined && chosen !== value) {
              onChoose(chosen);
            }
          }}
        >
          {values.map((each) => (
            <Dropdown.Item key={each} id={each} textValue={words[each]}>
              <Label>{words[each]}</Label>
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
