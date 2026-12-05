# FilterTable

A table with status filter tabs and counts.

`window.BeautifulUI.FilterTable`. A Beautiful UI primitive (`components/primitives/FilterTable.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Look

Segmented filter pills with counts above a compact table.

## Use

- A demo with built-in sample rows.

## Example

```jsx
const { FilterTable } = window.BeautifulUI;

<FilterTable />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
