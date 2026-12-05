# Toast

Brief, non-blocking notifications that stack in a corner.

`window.BeautifulUI.Toast`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A white card on `shadow-overlay`, radius 12; the tone shows only in the small leading icon (green, red, accent), never as a coloured card. A quiet `ink-3` close X sits top right on the front toast (hidden on the ones stacked behind it). Motion: a toast slides in from its edge and settles on the strong ease-out, older toasts tuck behind it into a deck that fans out on hover, and a dismissed toast slides back out as it fades.

## Use

- Mount `<Toast.Provider />` once; call `toast('Title', { description })`, `toast.success`, `toast.danger`.
- One line of title; actions are `quiet` text buttons.

## Example

```jsx
const { Button, Toast, toast } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3">
  <Button onPress={() => toast.success('Invite sent', { description: 'Omar will get an email shortly.' })}>Success toast</Button>
  <Button onPress={() => toast.danger('Couldn’t save changes', { description: 'Trace ID 7f3a9c — try again.' })}>Error toast</Button>
  <Button onPress={() => toast('Workspace renamed', { description: 'Everyone will see the new name.' })}>Neutral toast</Button>
  <Toast.Provider />
</div>
```

## Parts

`Toast.Provider`, `Toast.Content`, `Toast.Indicator`, `Toast.Title`, `Toast.Description`, `Toast.ActionButton`, `Toast.CloseButton`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
