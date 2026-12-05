# ColorArea

A 2D saturation/brightness field for picking a colour.

`window.BeautifulUI.ColorArea`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`radius-control`, inner hairline, 18px thumb with a white 2px ring and a soft shadow.

## Use

- Pair with a hue ColorSlider.

## Example

```jsx
const { ColorArea } = window.BeautifulUI;

<ColorArea aria-label="Colour" defaultValue="hsb(219, 70%, 90%)" colorSpace="hsb" xChannel="saturation" yChannel="brightness"><ColorArea.Thumb /></ColorArea>
```

## Parts

`ColorArea.Thumb`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
