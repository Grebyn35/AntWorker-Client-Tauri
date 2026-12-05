# SearchList

A search box over a list of results with keyboard selection.

`window.BeautifulUI.SearchList`. A Beautiful UI primitive (`components/primitives/SearchList.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Look

Search field on top, 36px rows that glide on `hover`, matched text in `ink`.

## Use

- A demo with built-in sample results.

## Example

```jsx
const { SearchList } = window.BeautifulUI;

<SearchList />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
