# ValuePill

A small pill for a value inside text, like a date, amount or delta.

`window.BeautifulUI.ValuePill`. A Beautiful UI original (`components/atoms/ValuePill.tsx`), unchanged.

## Look

Tinted fill with a 28% tone ring; tones neutral, green, orange, red, accent.

## Use

- Green and red for deltas; neutral for dates and amounts.

## Example

```jsx
const { ValuePill } = window.BeautifulUI;

<p className="max-w-[420px] text-[14px] leading-7">Renews on <ValuePill>14 Dec 2026</ValuePill> at <ValuePill tone="accent">$149</ValuePill>; usage is <ValuePill tone="green">+8%</ValuePill> and two invoices are <ValuePill tone="red">overdue</ValuePill>.</p>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
