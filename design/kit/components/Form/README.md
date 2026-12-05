# Form

A form that wires validation and submit for the fields inside it.

`window.BeautifulUI.Form`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

No chrome of its own: fields stack with 14px gaps; actions sit in a row at the end, primary first.

## Use

- One `primary` submit button; `secondary` or `quiet` reset/cancel.
- Use `validationBehavior="aria"` for live validation.

## Example

```jsx
const { Button, Form, Input, Label, TextField } = window.BeautifulUI;

<Form className="flex w-[320px] flex-col gap-4" onSubmit={e => e.preventDefault()}>
  <TextField name="name" isRequired><Label>Full name</Label><Input placeholder="Ava Lindqvist" /></TextField>
  <TextField name="email" type="email" isRequired><Label>Work email</Label><Input placeholder="ava@company.com" /></TextField>
  <div className="flex gap-2"><Button type="submit" variant="primary">Create account</Button><Button type="reset">Reset</Button></div>
</Form>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
