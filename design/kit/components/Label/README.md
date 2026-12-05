# Label

The text label for a field.

`window.BeautifulUI.Label`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

13px medium `ink`; a required field adds a `red` asterisk.

## Use

- Every input needs one, visible or via aria-label.

## Example

```jsx
const { Input, Label, TextField } = window.BeautifulUI;

<TextField isRequired className="w-[280px]"><Label>Display name</Label><Input placeholder="Ava" /></TextField>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
