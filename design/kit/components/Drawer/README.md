# Drawer

A panel that slides in from an edge for settings or details without leaving the page.

`window.BeautifulUI.Drawer`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A `surface` panel inset 8px from the edge with `radius-window` corners and `shadow-overlay`; header, scrolling body, footer actions.

## Use

- Use for side tasks and record details; for a short decision use a Modal.

## Example

```jsx
const { Button, Checkbox, Drawer, Input, Label, TextField, buttonVariants } = window.BeautifulUI;

<Drawer>
  <Drawer.Trigger className={buttonVariants({ variant: 'secondary', size: 'md' })}>Open settings</Drawer.Trigger>
  <Drawer.Backdrop><Drawer.Content placement="right"><Drawer.Dialog>
    <Drawer.CloseTrigger />
    <Drawer.Header><Drawer.Heading>Notification settings</Drawer.Heading></Drawer.Header>
    <Drawer.Body>
      <p>Choose what we email you about. Security alerts are always sent.</p>
      <div className="mt-5 flex flex-col gap-3">
        <Checkbox defaultSelected><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>New sign-ins</Checkbox.Content></Checkbox>
        <Checkbox defaultSelected><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>Invites accepted</Checkbox.Content></Checkbox>
        <Checkbox><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>Weekly summary</Checkbox.Content></Checkbox>
      </div>
      <TextField className="mt-5" name="digest" defaultValue="ava@northwind.io"><Label>Send to</Label><Input type="email" /></TextField>
    </Drawer.Body>
    <Drawer.Footer><Button slot="close">Cancel</Button><Button slot="close" variant="primary">Save</Button></Drawer.Footer>
  </Drawer.Dialog></Drawer.Content></Drawer.Backdrop>
</Drawer>
```

## Parts

`Drawer.Trigger`, `Drawer.Backdrop`, `Drawer.Content`, `Drawer.Dialog`, `Drawer.Header`, `Drawer.Heading`, `Drawer.Body`, `Drawer.Footer`, `Drawer.Handle`, `Drawer.CloseTrigger`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
