# SearchField

A search input with a leading magnifier and a clear button.

`window.BeautifulUI.SearchField`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

The field surface with a 15px `ink-3` search icon at the start; the clear button appears once there is text.

## Use

- Use above lists and tables; filter as the person types.
- Give it an aria-label when there is no visible Label.

## Example

```jsx
const { SearchField } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

<SearchField className="w-[300px]" aria-label="Search members">
  <SearchField.Group><SearchField.SearchIcon /><SearchField.Input placeholder="Search members" /><SearchField.ClearButton /></SearchField.Group>
</SearchField>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
