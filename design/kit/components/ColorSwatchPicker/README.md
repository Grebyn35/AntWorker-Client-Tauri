# ColorSwatchPicker

A row of swatches to pick one colour from a fixed palette.

`window.BeautifulUI.ColorSwatchPicker`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Swatches with a ring when selected and a contrasting check.

## Use

- Best for 5-10 preset colours (labels, project colours).

## Example

```jsx
const { ColorSwatchPicker } = window.BeautifulUI;

<ColorSwatchPicker aria-label="Label colour" defaultValue="#3b82f6">
  {['#3b82f6', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#22c55e', '#64748b'].map(c => (
    <ColorSwatchPicker.Item key={c} color={c}><ColorSwatchPicker.Swatch /><ColorSwatchPicker.Indicator /></ColorSwatchPicker.Item>
  ))}
</ColorSwatchPicker>
```

## Parts

`ColorSwatchPicker.Item`, `ColorSwatchPicker.Swatch`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
