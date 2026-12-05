# FieldError

The validation message shown under an invalid field.

`window.BeautifulUI.FieldError`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

12px `red`; the field itself gets a red ring.

## Use

- Say how to fix it: 'Enter a complete email address', not 'Invalid'.

## Example

```jsx
const { FieldError, Input, Label, TextField } = window.BeautifulUI;

<TextField isInvalid className="w-[280px]" type="password" defaultValue="hunter"><Label>Password</Label><Input /><FieldError>Use at least 12 characters.</FieldError></TextField>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
