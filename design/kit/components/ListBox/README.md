# ListBox

A list of selectable options, used inside pickers or on its own in a card.

`window.BeautifulUI.ListBox`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

32px rows, `radius-control`, `hover` glide, `ink` check indicator at the right; sections get 11.5px `ink-3` headers.

## Use

- Rows can carry a 15px leading icon and a trailing description.

## Example

```jsx
const { Header, Icons, ListBox } = window.BeautifulUI;

<div className="w-[260px] rounded-[14px] bg-surface p-1.5 shadow-overlay">
  <ListBox aria-label="Workspaces" selectionMode="single" defaultSelectedKeys={['northwind']}>
    <ListBox.Section>
      <Header>Workspaces</Header>
      {[['northwind', 'Northwind'], ['acme', 'Acme Labs'], ['globex', 'Globex']].map(([id, n]) => (
        <ListBox.Item key={id} id={id} textValue={n}><Icons.Folder />{n}<ListBox.ItemIndicator /></ListBox.Item>
      ))}
    </ListBox.Section>
  </ListBox>
</div>
```

## Parts

`ListBox.Item`, `ListBox.ItemIndicator`, `ListBox.Section`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
