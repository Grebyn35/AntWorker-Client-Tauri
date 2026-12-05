# Sheet

A bottom sheet with a drag handle, for quick share or action panels.

`window.BeautifulUI.Sheet`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Rounded top corners, a 36px `line-strong` handle, the overlay backdrop.

## Use

- Best on narrow layouts; on desktop prefer Popover or Modal.

## Example

```jsx
const { Button, Sheet } = window.BeautifulUI;

<Sheet>
  <Sheet.Trigger><Button>Share</Button></Sheet.Trigger>
  <Sheet.Backdrop><Sheet.Content className="mx-auto max-w-[420px]"><Sheet.Dialog>
    <Sheet.Handle /><Sheet.CloseTrigger />
    <Sheet.Header><Sheet.Heading>Share project</Sheet.Heading></Sheet.Header>
    <Sheet.Body><p>Anyone in Northwind with the link can view this project.</p></Sheet.Body>
    <Sheet.Footer><Sheet.Close><Button>Done</Button></Sheet.Close><Sheet.Close><Button variant="primary">Copy link</Button></Sheet.Close></Sheet.Footer>
  </Sheet.Dialog></Sheet.Content></Sheet.Backdrop>
</Sheet>
```

## Parts

`Sheet.Trigger`, `Sheet.Close`, `Sheet.Backdrop`, `Sheet.Content`, `Sheet.Dialog`, `Sheet.Header`, `Sheet.Heading`, `Sheet.Body`, `Sheet.Footer`, `Sheet.Handle`, `Sheet.CloseTrigger`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
