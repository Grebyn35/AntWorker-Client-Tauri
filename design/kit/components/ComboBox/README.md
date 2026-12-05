# ComboBox

A text input with a filtered dropdown, for long lists the person can type into.

`window.BeautifulUI.ComboBox`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Field surface with a trailing chevron button; suggestions in the same popover list as Select.

## Use

- Use `allowsCustomValue` only when free text is valid.

## Example

```jsx
const { ComboBox, Input, Label, ListBox } = window.BeautifulUI;
const regions = ['Stockholm', 'Frankfurt', 'Dublin', 'Virginia', 'Oregon', 'Singapore', 'Tokyo', 'São Paulo'];

<ComboBox className="w-[260px]" defaultInputValue="">
  <Label>Region</Label>
  <ComboBox.InputGroup><Input placeholder="Type to search" /><ComboBox.Trigger /></ComboBox.InputGroup>
  <ComboBox.Popover><ListBox>{regions.map(r => <ListBox.Item key={r} id={r} textValue={r}>{r}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></ComboBox.Popover>
</ComboBox>
```

## Parts

`ComboBox.InputGroup`, `ComboBox.Value`, `ComboBox.Trigger`, `ComboBox.Popover`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
