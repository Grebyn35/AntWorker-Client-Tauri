# TextArea

A multi-line text input for notes, descriptions and messages.

`window.BeautifulUI.TextArea`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Same surface as Input with 8px vertical padding and a vertical resize handle.

## Use

- Wrap in TextField with a Label and a Description stating any limit.

## Example

```jsx
const { Description, Label, TextArea, TextField } = window.BeautifulUI;

<TextField name="bio" className="w-[320px]">
  <Label>About</Label>
  <TextArea placeholder="What does your team work on?" />
  <Description>Up to 280 characters.</Description>
</TextField>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
