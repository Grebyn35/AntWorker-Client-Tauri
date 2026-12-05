# Input

The bare text input, for use inside TextField or on its own with an aria-label.

`window.BeautifulUI.Input`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

The shared field surface: `inset` fill, hairline ring, 36px, 13px text, `ink-3` placeholder. `variant="secondary"` uses the grey `field` fill with no ring, for fields on tinted panels.

## Use

- Prefer TextField so label, description and error wire up automatically.

## Example

```jsx
const { Input } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[280px]">
  <Input aria-label="Name" placeholder="Full name" />
  <Input aria-label="Disabled" placeholder="Disabled" isDisabled disabled />
  <div className="rounded-card bg-inset p-3 shadow-hairline"><Input aria-label="On a tinted surface" placeholder="On a tinted surface" variant="secondary" fullWidth /></div>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
