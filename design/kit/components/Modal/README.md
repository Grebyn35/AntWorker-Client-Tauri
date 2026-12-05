# Modal

A centred dialog for focused tasks like inviting people or editing a record.

`window.BeautifulUI.Modal`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`radius-window`, `surface`, 24px padding; a `black/30` backdrop with 2px blur (`black/55` in dark); it pops in over 250ms from 0.96 scale. Header icon sits in a 32px `inset` tile.

## Use

- Title 14-16px semibold, body 13px `ink-2`, actions right-aligned: `quiet`/`secondary` cancel then one `primary`.
- Trigger: `Modal.Trigger className={buttonVariants({ variant: 'secondary', size: 'md' })}`.
- Sizes xs 320, sm 400, md 460 (default), lg 640.

## Example

```jsx
const { Button, Icons, Input, Label, Modal, TextField, buttonVariants } = window.BeautifulUI;

<Modal>
  <Modal.Trigger className={buttonVariants({ variant: 'secondary', size: 'md' })}>Invite people</Modal.Trigger>
  <Modal.Backdrop variant="blur"><Modal.Container><Modal.Dialog size="md">
    <Modal.CloseTrigger />
    <Modal.Header><Modal.Icon><Icons.UserPlus /></Modal.Icon><Modal.Heading>Invite people to Northwind</Modal.Heading></Modal.Header>
    <Modal.Body>
      <p>They’ll get an email with a link to join. Invites expire after 7 days.</p>
      <TextField className="mt-4" name="invite"><Label>Email addresses</Label><Input placeholder="name@company.com, …" /></TextField>
    </Modal.Body>
    <Modal.Footer><Button slot="close">Cancel</Button><Button slot="close" variant="primary">Send invites</Button></Modal.Footer>
  </Modal.Dialog></Modal.Container></Modal.Backdrop>
</Modal>
```

## Parts

`Modal.Trigger`, `Modal.Backdrop`, `Modal.Container`, `Modal.Dialog`, `Modal.Header`, `Modal.Body`, `Modal.Footer`, `Modal.CloseTrigger`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
