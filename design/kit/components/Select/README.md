# Select

A dropdown for choosing one option from a list.

`window.BeautifulUI.Select`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A field-surface trigger with the value in `ink` (placeholder `ink-3`) and a chevron; the list opens in a `surface` popover on `shadow-overlay` with 32px rows that glide on `hover`, a check marking the selection.

## Use

- Wrap options in `Select.Popover` > `ListBox` with `ListBox.Item` + `ListBox.ItemIndicator`.
- Over ~10 options, use ComboBox or Autocomplete instead.

## Example

```jsx
const { Label, ListBox, Select } = window.BeautifulUI;
const roles = [{ id: 'owner', name: 'Owner' }, { id: 'admin', name: 'Admin' }, { id: 'member', name: 'Member' }, { id: 'viewer', name: 'Viewer' }];
const regions = ['Stockholm', 'Frankfurt', 'Dublin', 'Virginia', 'Oregon', 'Singapore', 'Tokyo', 'São Paulo'];
const roleItems = roles.map(r => <ListBox.Item key={r.id} id={r.id} textValue={r.name}>{r.name}<ListBox.ItemIndicator /></ListBox.Item>);

<div className="flex flex-col gap-3 w-[260px]">
  <Select defaultSelectedKey="member" placeholder="Choose a role">
    <Label>Role</Label>
    <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
    <Select.Popover><ListBox>{roleItems}</ListBox></Select.Popover>
  </Select>
  <Select placeholder="Choose a region">
    <Label>Region</Label>
    <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
    <Select.Popover><ListBox>{regions.map(r => <ListBox.Item key={r} id={r} textValue={r}>{r}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
  </Select>
</div>
```

## Parts

`Select.Trigger`, `Select.Value`, `Select.Indicator`, `Select.ClearButton`, `Select.Popover`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
