# Autocomplete

A select whose popover has a search field, for picking people or records.

`window.BeautifulUI.Autocomplete`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Select's trigger; the popover opens with an inset search field above the list.

## Use

- Pair with `useFilter` for matching; show 'No results' with an EmptyState-style line.

## Example

```jsx
const { Autocomplete, EmptyState, Label, ListBox, SearchField, useFilter } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

function AutocompleteExample() {
  const { contains } = useFilter({ sensitivity: 'base' });
  return (
    <Autocomplete className="w-[260px]" placeholder="Assign an owner">
      <Label>Owner</Label>
      <Autocomplete.Trigger><Autocomplete.Value /><Autocomplete.Indicator /></Autocomplete.Trigger>
      <Autocomplete.Popover>
        <Autocomplete.Filter filter={contains}>
          <SearchField autoFocus aria-label="Search people" variant="secondary">
            <SearchField.Group><SearchField.SearchIcon /><SearchField.Input placeholder="Search people" /><SearchField.ClearButton /></SearchField.Group>
          </SearchField>
          <ListBox renderEmptyState={() => <EmptyState>No one matches</EmptyState>}>
            {members.map(m => <ListBox.Item key={m.id} id={m.id} textValue={m.name}>{m.name}<ListBox.ItemIndicator /></ListBox.Item>)}
          </ListBox>
        </Autocomplete.Filter>
      </Autocomplete.Popover>
    </Autocomplete>
  );
}
```

## Parts

`Autocomplete.Trigger`, `Autocomplete.Value`, `Autocomplete.Indicator`, `Autocomplete.ClearButton`, `Autocomplete.Popover`, `Autocomplete.Filter`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
