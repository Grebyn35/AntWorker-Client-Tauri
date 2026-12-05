# ColorField

A text input for a hex or channel value.

`window.BeautifulUI.ColorField`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

The field surface with a swatch at the start.

## Use

- Pair with a picker for people who know the value.

## Example

```jsx
const { ColorField, ColorSwatch, Label } = window.BeautifulUI;

<ColorField className="w-[220px]" defaultValue="#3B82F6"><Label>Brand colour</Label>
<ColorField.Group><ColorField.Prefix><ColorSwatch color="#3B82F6" size="xs" /></ColorField.Prefix><ColorField.Input /></ColorField.Group></ColorField>
```

## Parts

`ColorField.Group`, `ColorField.Input`, `ColorField.Prefix`, `ColorField.Suffix`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
