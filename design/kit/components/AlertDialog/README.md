# AlertDialog

A confirmation dialog for destructive or irreversible actions.

`window.BeautifulUI.AlertDialog`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

As Modal, with a status icon tile (red-tint for danger) and the confirm button in red: Button's `danger` variant.

## Use

- Name the thing and the consequence: 'Delete Northwind?' + what is lost.
- Cancel first, destructive action last.

## Example

```jsx
const { AlertDialog, Button, buttonVariants } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

<AlertDialog>
  <AlertDialog.Trigger className={buttonVariants({ variant: 'secondary', size: 'md' })}>Delete workspace</AlertDialog.Trigger>
  <AlertDialog.Backdrop><AlertDialog.Container><AlertDialog.Dialog size="sm">
    <AlertDialog.Header><AlertDialog.Icon status="danger" /><AlertDialog.Heading>Delete Northwind?</AlertDialog.Heading></AlertDialog.Header>
    <AlertDialog.Body><p>All projects, members and audit logs are removed. This can’t be undone.</p></AlertDialog.Body>
    <AlertDialog.Footer><Button slot="close">Cancel</Button><Button slot="close" variant="danger">Delete workspace</Button></AlertDialog.Footer>
  </AlertDialog.Dialog></AlertDialog.Container></AlertDialog.Backdrop>
</AlertDialog>
```

## Parts

`AlertDialog.Trigger`, `AlertDialog.Backdrop`, `AlertDialog.Container`, `AlertDialog.Dialog`, `AlertDialog.Header`, `AlertDialog.Heading`, `AlertDialog.Body`, `AlertDialog.Footer`, `AlertDialog.Icon`, `AlertDialog.CloseTrigger`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
