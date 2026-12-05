# Checkbox

A checkbox with label, for independent on/off choices.

`window.BeautifulUI.Checkbox`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Beautiful UI's records checkbox: 18px, `radius-chip`, hairline border; checked and indeterminate fill with `accent` and a white mark.

## Use

- Labels 13px `ink`, 8px from the box; disabled at 50% opacity.
- Use `isIndeterminate` for a select-all whose children are mixed.

## Example

```jsx
const { Checkbox } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

<div className="flex flex-col gap-3">
  <Checkbox defaultSelected><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>Email me about new sign-ins</Checkbox.Content></Checkbox>
  <Checkbox><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>Weekly summary</Checkbox.Content></Checkbox>
  <Checkbox isIndeterminate><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>Select all members</Checkbox.Content></Checkbox>
  <Checkbox isDisabled><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>Product updates (managed by your admin)</Checkbox.Content></Checkbox>
</div>
```

## Parts

`Checkbox.Content`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
