# ToggleButton

A button that stays on or off, for formatting toggles, 'notify me' and pinned states.

`window.BeautifulUI.ToggleButton`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Off it is a `secondary` pill; on it fills with `accent-tint`, takes `accent-ink` text and a faint accent ring. Icon-only toggles are quiet 32px squares.

## Use

- Use for a binary state on one item; for one-of-many choose ToggleButtonGroup or SegmentedControl.
- Icon-only toggles need `aria-label`.

## Example

```jsx
const { Icons, ToggleButton } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3"><ToggleButton defaultSelected><Icons.Bell />Notify me</ToggleButton><ToggleButton>Pin</ToggleButton><ToggleButton variant="ghost" isIconOnly aria-label="Star"><Icons.Settings /></ToggleButton></div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
