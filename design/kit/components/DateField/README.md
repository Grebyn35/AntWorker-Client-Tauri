# DateField

A segmented date input typed part by part.

`window.BeautifulUI.DateField`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Field surface; each segment highlights with `accent-tint` and `accent-ink` when focused.

## Use

- Use when the date is typed often; otherwise DatePicker.

## Example

```jsx
const { DateField, Icons, Label, parseDate } = window.BeautifulUI;

<DateField className="w-[220px]" defaultValue={parseDate('2026-12-03')}>
  <Label>Start date</Label>
  <DateField.Group><DateField.Prefix><Icons.Calendar /></DateField.Prefix><DateField.Input>{(s) => <DateField.Segment segment={s} />}</DateField.Input></DateField.Group>
</DateField>
```

## Parts

`DateField.Group`, `DateField.Input`, `DateField.Segment`, `DateField.InputContainer`, `DateField.Prefix`, `DateField.Suffix`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
