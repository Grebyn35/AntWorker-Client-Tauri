# ColorSlider

A slider for one colour channel, such as hue or alpha.

`window.BeautifulUI.ColorSlider`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

14px pill track showing the channel gradient, the same thumb as ColorArea; label and output above.

## Use

- Use `channel="hue"` or `"alpha"`.

## Example

```jsx
const { ColorSlider, Label } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[260px]">
  <ColorSlider channel="hue" colorSpace="hsl" defaultValue="hsl(219, 90%, 55%)"><Label>Hue</Label><ColorSlider.Output /><ColorSlider.Track><ColorSlider.Thumb /></ColorSlider.Track></ColorSlider>
  <ColorSlider channel="alpha" defaultValue="hsla(219, 90%, 55%, 0.6)"><Label>Opacity</Label><ColorSlider.Output /><ColorSlider.Track><ColorSlider.Thumb /></ColorSlider.Track></ColorSlider>
</div>
```

## Parts

`ColorSlider.Output`, `ColorSlider.Track`, `ColorSlider.Thumb`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
