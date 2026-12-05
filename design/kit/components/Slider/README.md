# Slider

A slider for a value or range, with label and live output.

`window.BeautifulUI.Slider`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

4px `line-strong` track with an `ink` fill and a 16px white thumb on `shadow-btn`; label left, tabular output right in `ink-2`.

## Use

- Pass an array `defaultValue` for a range.
- Format the output (min, %, kr) with `formatOptions`.

## Example

```jsx
const { Label, Slider } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[300px]">
  <Slider defaultValue={40} className="w-full"><Label>Session timeout</Label><Slider.Output>{({ state }) => `${state.getThumbValue(0)} min`}</Slider.Output><Slider.Track><Slider.Fill /><Slider.Thumb /></Slider.Track></Slider>
  <Slider defaultValue={[20, 70]} className="w-full"><Label>Price range</Label><Slider.Output /><Slider.Track>{({ state }) => <>{<Slider.Fill />}{state.values.map((_, i) => <Slider.Thumb key={i} index={i} />)}</>}</Slider.Track></Slider>
</div>
```

## Parts

`Slider.Output`, `Slider.Track`, `Slider.Fill`, `Slider.Thumb`, `Slider.Steps`, `Slider.Marks`, `Slider.Mark`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
