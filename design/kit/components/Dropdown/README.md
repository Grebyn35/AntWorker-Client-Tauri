# Dropdown

A menu of actions opened from a button, such as row or account actions.

`window.BeautifulUI.Dropdown`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A `surface` menu on `shadow-overlay`, radius 12-14, 6px padding; 32px rows with 15px icons that glide on `hover`; destructive rows in `red` with a `red-tint` hover; sections divided by `line`.

## Use

- Trigger with `Dropdown.Trigger` styled by `buttonVariants`, or an icon button.
- Put destructive actions last, after a separator.

## Example

```jsx
const { Dropdown, Icons, Label, buttonVariants } = window.BeautifulUI;

<Dropdown>
  <Dropdown.Trigger className={buttonVariants({ variant: 'secondary', size: 'md' })} aria-label="Member actions">Actions</Dropdown.Trigger>
  <Dropdown.Popover placement="bottom start">
    <Dropdown.Menu>
      <Dropdown.Item id="edit" textValue="Edit role"><Icons.EditPencil /><Label>Edit role</Label></Dropdown.Item>
      <Dropdown.Item id="resend" textValue="Resend invite"><Icons.Mail /><Label>Resend invite</Label></Dropdown.Item>
      <Dropdown.Item id="copy" textValue="Copy email"><Icons.Copy /><Label>Copy email</Label></Dropdown.Item>
      <Dropdown.Item id="remove" textValue="Remove from workspace" variant="danger"><Icons.Trash /><Label>Remove from workspace</Label></Dropdown.Item>
    </Dropdown.Menu>
  </Dropdown.Popover>
</Dropdown>
```

## Parts

`Dropdown.Trigger`, `Dropdown.Popover`, `Dropdown.Menu`, `Dropdown.Section`, `Dropdown.Item`, `Dropdown.ItemIndicator`, `Dropdown.SubmenuIndicator`, `Dropdown.SubmenuTrigger`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
