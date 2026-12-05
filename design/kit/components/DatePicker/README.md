# DatePicker

A date field with a calendar popover.

`window.BeautifulUI.DatePicker`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

DateField plus a calendar button; the calendar opens in a `surface` popover.

## Use

- Bound with `minValue`/`maxValue` when only some dates are valid.

## Example

```jsx
const { Calendar, DateField, DatePicker, Label, parseDate } = window.BeautifulUI;
const dateCal = (Cal) => (
  <>
    <Cal.Header><Cal.YearPickerTrigger><Cal.YearPickerTriggerHeading /><Cal.YearPickerTriggerIndicator /></Cal.YearPickerTrigger><Cal.NavButton slot="previous" /><Cal.NavButton slot="next" /></Cal.Header>
    <Cal.Grid><Cal.GridHeader>{(d) => <Cal.HeaderCell>{d}</Cal.HeaderCell>}</Cal.GridHeader><Cal.GridBody>{(date) => <Cal.Cell date={date} />}</Cal.GridBody></Cal.Grid>
    <Cal.YearPickerGrid><Cal.YearPickerGridBody>{({ year }) => <Cal.YearPickerCell year={year} />}</Cal.YearPickerGridBody></Cal.YearPickerGrid>
  </>
);

<DatePicker className="w-[240px]" defaultValue={parseDate('2026-12-14')}>
  <Label>Renewal date</Label>
  <DateField.Group fullWidth><DateField.Input>{(s) => <DateField.Segment segment={s} />}</DateField.Input>
    <DateField.Suffix><DatePicker.Trigger><DatePicker.TriggerIndicator /></DatePicker.Trigger></DateField.Suffix></DateField.Group>
  <DatePicker.Popover><Calendar aria-label="Renewal date">{dateCal(Calendar)}</Calendar></DatePicker.Popover>
</DatePicker>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
