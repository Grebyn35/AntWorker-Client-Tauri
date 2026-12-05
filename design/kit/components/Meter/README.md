# Meter

Shows a known amount within a range, like storage or seats used.

`window.BeautifulUI.Meter`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

6px `line` track with an `ink` fill by default; `color` accent, success, warning or danger tints the fill. Label and tabular value above.

## Use

- Use for quantities, ProgressBar for task progress.

## Example

```jsx
const { Label, Meter } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[300px]">
  <Meter value={62}><Label>Storage</Label><Meter.Output /><Meter.Track><Meter.Fill /></Meter.Track></Meter>
  <Meter value={91} color="danger"><Label>Seats</Label><Meter.Output /><Meter.Track><Meter.Fill /></Meter.Track></Meter>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
