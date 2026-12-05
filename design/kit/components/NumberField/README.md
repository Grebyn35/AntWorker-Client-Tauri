# NumberField

A numeric input with stepper buttons, for seats, quantities and limits.

`window.BeautifulUI.NumberField`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A centred tabular number between two 28px quiet stepper buttons inside the field surface.

## Use

- Set `minValue`/`maxValue` and `step`; format with `formatOptions`.
- Say the unit in the Label or Description, not inside the field.

## Example

```jsx
const { Description, Label, NumberField } = window.BeautifulUI;

<NumberField defaultValue={5} minValue={1} maxValue={50} className="w-[200px]">
  <Label>Seats</Label>
  <NumberField.Group><NumberField.DecrementButton /><NumberField.Input className="w-full text-center" /><NumberField.IncrementButton /></NumberField.Group>
  <Description>Billed per seat each month.</Description>
</NumberField>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
