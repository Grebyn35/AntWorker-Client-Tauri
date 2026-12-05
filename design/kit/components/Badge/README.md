# Badge

A count or dot pinned to an avatar or icon.

`window.BeautifulUI.Badge`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

An 18px pill, `ink` with `canvas` text by default (or `danger`, `accent`, `success` colours), ringed 2px in `surface` to cut it out of the anchor; `sm` is a 10px dot.

## Use

- Wrap the anchor in `Badge.Anchor`.

## Example

```jsx
const { Avatar, Badge, Icons } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3 gap-6">
  <Badge.Anchor><Avatar><Avatar.Fallback color="accent">AL</Avatar.Fallback></Avatar><Badge color="danger">3</Badge></Badge.Anchor>
  <Badge.Anchor><span className="primitive-icon-button bg-surface text-ink-2 shadow-btn"><Icons.Bell /></span><Badge size="sm" color="accent" /></Badge.Anchor>
  <Badge.Anchor><Avatar><Avatar.Fallback>KN</Avatar.Fallback></Avatar><Badge color="success" variant="soft" placement="bottom-right">On</Badge></Badge.Anchor>
</div>
```

## Parts

`Badge.Anchor`, `Badge.Label`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
