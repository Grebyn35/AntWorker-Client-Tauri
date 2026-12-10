// The search field: HeroUI's parts, whose button that clears the field carries a tooltip of the
// name that React Aria gives it (UI-10, ADR-0029).

import { SearchField as HeroSearchField, type SearchFieldClearButtonProps, Tooltip } from '@heroui/react';
import { type ComponentProps, useLayoutEffect, useRef, useState } from 'react';

/**
 * The button that clears the field, with HeroUI's tooltip of its name, which React Aria gives it in
 * the window's language, `Clear search` in English, and which shows under the pointer, since the
 * keys don't reach the button (COMPONENTS-031).
 */
function ClearButton(props: SearchFieldClearButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  const [name, setName] = useState<string>();
  useLayoutEffect(() => {
    setName(button.current?.getAttribute('aria-label') ?? undefined);
  });
  return (
    <Tooltip isDisabled={name === undefined}>
      <HeroSearchField.ClearButton {...props} ref={button} />
      <Tooltip.Content>{name}</Tooltip.Content>
    </Tooltip>
  );
}

/** A field that a person types a search in, as HeroUI's parts draw it, with `ClearButton`. */
export function SearchField(props: ComponentProps<typeof HeroSearchField>) {
  return <HeroSearchField {...props} />;
}
SearchField.Root = SearchField;
SearchField.Group = HeroSearchField.Group;
SearchField.Input = HeroSearchField.Input;
SearchField.SearchIcon = HeroSearchField.SearchIcon;
SearchField.ClearButton = ClearButton;
