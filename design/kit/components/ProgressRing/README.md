# ProgressRing

Beautiful UI's small progress ring with a number in the middle.

`window.BeautifulUI.ProgressRing`. A Beautiful UI original (`components/atoms/ProgressRing.tsx`), unchanged.

## Look

A thin tone ring (orange, green, red, accent) around a step number.

## Use

- `progress` 0-1, `tone`, `size`; use for steps in task lists.

## Example

```jsx
const { ProgressRing } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3 gap-4"><ProgressRing progress={0.25}>1</ProgressRing><ProgressRing progress={0.6} tone="accent">3</ProgressRing><ProgressRing progress={1} tone="green">5</ProgressRing><ProgressRing progress={0.4} tone="red" size={36}>2</ProgressRing></div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
