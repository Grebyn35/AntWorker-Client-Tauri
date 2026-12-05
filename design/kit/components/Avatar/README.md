# Avatar

A person's picture or initials.

`window.BeautifulUI.Avatar`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Round with a faint hairline; initials in white on solid `accent`, `green`, `orange`, `red` or `ink-3`; `soft` uses the tint with coloured text.

## Use

- Sizes sm 24, md 32, lg 40.

## Example

```jsx
const { Avatar } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3">
  <Avatar><Avatar.Fallback color="accent">AL</Avatar.Fallback></Avatar>
  <Avatar><Avatar.Fallback color="success">OH</Avatar.Fallback></Avatar>
  <Avatar><Avatar.Fallback color="warning">LF</Avatar.Fallback></Avatar>
  <Avatar><Avatar.Fallback>KN</Avatar.Fallback></Avatar>
  <Avatar size="lg" variant="soft"><Avatar.Fallback color="accent">AL</Avatar.Fallback></Avatar>
  <Avatar size="sm"><Avatar.Fallback color="danger">R</Avatar.Fallback></Avatar>
</div>
```

## Parts

`Avatar.Image`, `Avatar.Fallback`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
