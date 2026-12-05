# CheckboxGroup

A labelled group of checkboxes for picking several options.

`window.BeautifulUI.CheckboxGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Group label 13px medium; boxes stacked 8px apart.

## Use

- Use for permissions and multi-select filters under 7 options; more belongs in a list.

## Example

```jsx
const { Checkbox, CheckboxGroup, Label } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

<CheckboxGroup defaultValue={['read', 'invite']} name="permissions">
  <Label>Member permissions</Label>
  {[['read', 'View projects'], ['invite', 'Invite members'], ['billing', 'Manage billing']].map(([v, l]) => (
    <Checkbox key={v} value={v}><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>{l}</Checkbox.Content></Checkbox>
  ))}
</CheckboxGroup>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
