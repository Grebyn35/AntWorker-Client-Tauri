# ButtonGroup

Joins related Buttons into one pill with hairline dividers, for split actions like Export + more.

`window.BeautifulUI.ButtonGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A single `surface` pill with `shadow-btn`; buttons inside lose their own ring and share it, separated by 1px `line` rules. Hovered segments take `inset`.

## Use

- Put `ButtonGroup.Separator` between buttons (or inside the following button).
- Keep it to 2-4 actions; more belongs in a Dropdown.
- Children are Beautiful UI `Button`s.

## Example

```jsx
const { Button, ButtonGroup, Icons } = window.BeautifulUI;

<ButtonGroup><Button><Icons.Download />Export</Button><ButtonGroup.Separator /><Button aria-label="More export options"><Icons.MoreHoriz /></Button></ButtonGroup>
```

## Parts

`ButtonGroup.Separator`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
