# StatusPill

A rounded status label with a coloured dot.

`window.BeautifulUI.StatusPill`. A Beautiful UI original (`components/atoms/StatusPill.tsx`), unchanged.

## Look

24px pill, 13px medium text in the tone colour on its tint (neutral: `ink-2` on `inset`), a 6px dot.

## Use

- Tones: green, orange, red, accent, neutral.
- Always keep the dot: colour is never the only signal.

## Example

```jsx
const { StatusPill } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3"><StatusPill tone="green">Completed</StatusPill><StatusPill tone="orange">Needs review</StatusPill><StatusPill tone="red">Failed</StatusPill><StatusPill tone="accent">Active</StatusPill><StatusPill>Draft</StatusPill></div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
