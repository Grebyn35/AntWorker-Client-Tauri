# Pagination

Moves through pages of a table or list.

`window.BeautifulUI.Pagination`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

28px quiet buttons, the current page raised on `surface` with `shadow-raised`; Previous/Next with chevrons; summary in `ink-2`.

## Use

- Show a '41-80 of 212' summary at the start.

## Example

```jsx
const { Pagination } = window.BeautifulUI;

function PaginationExample() {
  const [page, setPage] = React.useState(2);
  return (
    <Pagination>
      <Pagination.Summary>41–80 of 212</Pagination.Summary>
      <Pagination.Content>
        <Pagination.Item><Pagination.Previous isDisabled={page === 1} onPress={() => setPage(p => p - 1)}><Pagination.PreviousIcon />Previous</Pagination.Previous></Pagination.Item>
        {[1, 2, 3].map(p => <Pagination.Item key={p}><Pagination.Link isActive={p === page} onPress={() => setPage(p)}>{p}</Pagination.Link></Pagination.Item>)}
        <Pagination.Item><Pagination.Ellipsis /></Pagination.Item>
        <Pagination.Item><Pagination.Link onPress={() => setPage(6)} isActive={page === 6}>6</Pagination.Link></Pagination.Item>
        <Pagination.Item><Pagination.Next isDisabled={page === 6} onPress={() => setPage(p => p + 1)}>Next<Pagination.NextIcon /></Pagination.Next></Pagination.Item>
      </Pagination.Content>
    </Pagination>
  );
}
```

## Parts

`Pagination.Summary`, `Pagination.Content`, `Pagination.Item`, `Pagination.Link`, `Pagination.Previous`, `Pagination.PreviousIcon`, `Pagination.Ellipsis`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
