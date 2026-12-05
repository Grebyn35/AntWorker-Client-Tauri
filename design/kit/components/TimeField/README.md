# TimeField

A segmented time input.

`window.BeautifulUI.TimeField`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Same as DateField.

## Use

- Set `hourCycle` to 24 for Swedish users.

## Example

```jsx
const { Label, TimeField, parseTime } = window.BeautifulUI;

<TimeField className="w-[180px]" defaultValue={parseTime('09:30')}>
  <Label>Daily digest at</Label>
  <TimeField.Group><TimeField.Input>{(s) => <TimeField.Segment segment={s} />}</TimeField.Input></TimeField.Group>
</TimeField>
```

## Parts

`TimeField.Group`, `TimeField.Input`, `TimeField.Segment`, `TimeField.Prefix`, `TimeField.Suffix`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
