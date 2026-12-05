# ColorPicker

A swatch trigger that opens a full colour picker.

`window.BeautifulUI.ColorPicker`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Swatch and label trigger; popover holds ColorArea, a hue slider and optionally a field.

## Use

- Compose `ColorPicker.Trigger` and `ColorPicker.Popover` with the colour parts you need.

## Example

```jsx
const { ColorArea, ColorPicker, ColorSlider, ColorSwatch, Label } = window.BeautifulUI;

<ColorPicker defaultValue="#3B82F6">
  <ColorPicker.Trigger><ColorSwatch size="lg" /><Label>Accent colour</Label></ColorPicker.Trigger>
  <ColorPicker.Popover>
    <ColorArea aria-label="Colour" colorSpace="hsb" xChannel="saturation" yChannel="brightness"><ColorArea.Thumb /></ColorArea>
    <ColorSlider channel="hue" colorSpace="hsb"><Label>Hue</Label><ColorSlider.Output /><ColorSlider.Track><ColorSlider.Thumb /></ColorSlider.Track></ColorSlider>
  </ColorPicker.Popover>
</ColorPicker>
```

## Parts

`ColorPicker.Trigger`, `ColorPicker.Popover`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
