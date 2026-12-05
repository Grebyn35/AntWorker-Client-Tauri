# Spinner

An indeterminate loading spinner.

`window.BeautifulUI.Spinner`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A 16px, 1.5px ring in `ink-2` with one solid quarter, spinning at 700ms; `color` accent, success, warning, danger or current.

## Use

- Use inside buttons and small areas; for content areas use Skeleton.

## Example

```jsx
const { Spinner } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3"><Spinner size="sm" /><Spinner /><Spinner size="lg" color="accent" /><span className="inline-flex items-center gap-2 text-[13px] text-ink-2"><Spinner size="sm" color="current" />Saving…</span></div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
