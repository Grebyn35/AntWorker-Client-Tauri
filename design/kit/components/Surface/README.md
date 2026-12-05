# Surface

A plain background panel in one of three levels.

`window.BeautifulUI.Surface`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`default` is `surface` with `shadow-card`; `secondary` `inset` with a hairline; `tertiary` a `hover-2` fill.

## Use

- Use for grouping without card semantics.

## Example

```jsx
const { Surface } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3">
  {['default', 'secondary', 'tertiary'].map(v => <Surface key={v} variant={v} className="flex h-20 w-32 items-end p-3 text-[12px] text-ink-2">{v}</Surface>)}
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
