# Shimmer

Beautiful UI's text shimmer for 'working on it' labels.

`window.BeautifulUI.Shimmer`. A Beautiful UI original (`components/atoms/Shimmer.tsx`), unchanged.

## Look

A light sweep across `ink-2` text.

## Use

- Wrap a short status line, e.g. 'Generating report…'.

## Example

```jsx
const { Shimmer } = window.BeautifulUI;

<p className="text-[14px] font-medium"><Shimmer>Generating report…</Shimmer></p>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
