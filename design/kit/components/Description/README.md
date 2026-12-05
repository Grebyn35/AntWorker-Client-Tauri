# Description

Helper text under a field.

`window.BeautifulUI.Description`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

12px `ink-2`, 4px under the field.

## Use

- Say what the value is for or its format; never repeat the label.

## Example

```jsx
const { Description, Input, Label, TextField } = window.BeautifulUI;

<TextField className="w-[280px]" defaultValue="ava"><Label>Username</Label><Input /><Description>Lowercase letters, numbers and dashes.</Description></TextField>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
