# Fieldset

Groups related fields under a legend and description, with an actions row.

`window.BeautifulUI.Fieldset`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Legend 14px semibold, description 12px `ink-2`, fields 14px apart, actions with a 4px top gap.

## Use

- Use for settings sections; give each its own save action or one for the page.

## Example

```jsx
const { Button, Description, FieldGroup, Fieldset, Form, Input, Label, TextField } = window.BeautifulUI;

<Form className="w-[360px]" onSubmit={e => e.preventDefault()}>
  <Fieldset>
    <Fieldset.Legend>Profile</Fieldset.Legend>
    <Description>How you appear to your teammates.</Description>
    <FieldGroup>
      <TextField name="name" defaultValue="Ava Lindqvist"><Label>Name</Label><Input /></TextField>
      <TextField name="title"><Label>Title</Label><Input placeholder="e.g. Product designer" /></TextField>
    </FieldGroup>
    <Fieldset.Actions><Button type="submit" variant="primary" size="sm">Save changes</Button><Button type="reset" size="sm">Cancel</Button></Fieldset.Actions>
  </Fieldset>
</Form>
```

## Parts

`Fieldset.Legend`, `Fieldset.Group`, `Fieldset.Actions`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
