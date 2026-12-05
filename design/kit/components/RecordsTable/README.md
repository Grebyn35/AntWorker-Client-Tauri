# RecordsTable

Beautiful UI's spreadsheet-style records table with tags, selection and a calculation footer.

`window.BeautifulUI.RecordsTable`. A Beautiful UI primitive (`components/primitives/RecordsTable.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Look

35px rows, row numbers, tinted category tags, a sticky header with icons, column selection in `accent` 4%.

## Use

- A demo with built-in sample records.

## Example

```jsx
const { RecordsTable } = window.BeautifulUI;

<RecordsTable />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
