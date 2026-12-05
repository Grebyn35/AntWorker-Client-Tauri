# DiffTable

A before/after table where changes are toggled row by row.

`window.BeautifulUI.DiffTable`. A Beautiful UI primitive (`components/primitives/DiffTable.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Look

Removed rows in `red-tint`, added in `green-tint`, a toggle per row and an apply bar.

## Use

- A demo with built-in sample changes.

## Example

```jsx
const { DiffTable } = window.BeautifulUI;

<DiffTable />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
