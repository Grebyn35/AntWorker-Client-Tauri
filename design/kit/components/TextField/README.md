# TextField

A labelled single-line text input with description and error slots.

`window.BeautifulUI.TextField`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Label 13px medium `ink` above a 36px field: `inset` fill, hairline ring, `radius-control`. Focus turns the fill `surface` with a 1px `accent` ring; invalid shows a `red` ring and 12px red message.

## Use

- Put `defaultValue`/`value` on TextField, not on Input.
- Description in 12px `ink-2` under the field; errors replace nothing, they appear below.
- Use `isRequired` for the red asterisk.

## Example

```jsx
const { Description, FieldError, Input, Label, TextField } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[280px]">
  <TextField name="workspace" defaultValue="Northwind">
    <Label>Workspace name</Label>
    <Input placeholder="Acme Inc." />
    <Description>Shown to everyone you invite.</Description>
  </TextField>
  <TextField name="email" isInvalid isRequired defaultValue="ava@northwind">
    <Label>Email</Label>
    <Input />
    <FieldError>Enter a complete email address.</FieldError>
  </TextField>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
