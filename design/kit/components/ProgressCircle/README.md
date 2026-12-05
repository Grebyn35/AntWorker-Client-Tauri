# ProgressCircle

A circular progress indicator.

`window.BeautifulUI.ProgressCircle`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A 28px ring in the text colour (`ink`) on a faint track; `color` tints it.

## Use

- Use where space is tight; with a number for determinate progress.

## Example

```jsx
const { ProgressCircle } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3">
  {[[25, 'default'], [60, 'accent'], [90, 'success']].map(([v, c]) => <ProgressCircle key={c} value={v} color={c} aria-label={`${v}%`}><ProgressCircle.Track><ProgressCircle.TrackCircle /><ProgressCircle.FillCircle /></ProgressCircle.Track></ProgressCircle>)}
  <ProgressCircle isIndeterminate aria-label="Loading"><ProgressCircle.Track><ProgressCircle.TrackCircle /><ProgressCircle.FillCircle /></ProgressCircle.Track></ProgressCircle>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
