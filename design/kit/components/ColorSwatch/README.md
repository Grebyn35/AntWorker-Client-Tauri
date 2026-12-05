# ColorSwatch

A circle showing a colour value.

`window.BeautifulUI.ColorSwatch`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Round, with a 1px inner hairline so white and pale colours keep an edge.

## Use

- Sizes xs-xl; use beside a label for tag or theme colours.

## Example

```jsx
const { ColorSwatch } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3">{['#3b82f6', '#22c55e', '#f97316', '#ef4444', '#111827'].map(c => <ColorSwatch key={c} color={c} />)}<ColorSwatch color="#3b82f6" shape="circle" size="lg" /></div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
