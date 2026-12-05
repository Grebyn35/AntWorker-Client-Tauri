# DateRangePicker

Two date fields and a range calendar, for report periods and bookings.

`window.BeautifulUI.DateRangePicker`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Start and end segments joined by an en dash; the range shows as an `accent-tint` band with `accent` ends.

## Use

- Offer presets (Last 7 days) beside it for common ranges.

## Example

```jsx
const { DateField, DateRangePicker, Label, RangeCalendar, parseDate } = window.BeautifulUI;
const dateCal = (Cal) => (
  <>
    <Cal.Header><Cal.YearPickerTrigger><Cal.YearPickerTriggerHeading /><Cal.YearPickerTriggerIndicator /></Cal.YearPickerTrigger><Cal.NavButton slot="previous" /><Cal.NavButton slot="next" /></Cal.Header>
    <Cal.Grid><Cal.GridHeader>{(d) => <Cal.HeaderCell>{d}</Cal.HeaderCell>}</Cal.GridHeader><Cal.GridBody>{(date) => <Cal.Cell date={date} />}</Cal.GridBody></Cal.Grid>
    <Cal.YearPickerGrid><Cal.YearPickerGridBody>{({ year }) => <Cal.YearPickerCell year={year} />}</Cal.YearPickerGridBody></Cal.YearPickerGrid>
  </>
);

<DateRangePicker className="w-[300px]" defaultValue={{ start: parseDate('2026-12-01'), end: parseDate('2026-12-07') }}>
  <Label>Report period</Label>
  <DateField.Group fullWidth>
    <DateField.Input slot="start">{(s) => <DateField.Segment segment={s} />}</DateField.Input><DateRangePicker.RangeSeparator />
    <DateField.Input slot="end">{(s) => <DateField.Segment segment={s} />}</DateField.Input>
    <DateField.Suffix><DateRangePicker.Trigger><DateRangePicker.TriggerIndicator /></DateRangePicker.Trigger></DateField.Suffix>
  </DateField.Group>
  <DateRangePicker.Popover><RangeCalendar aria-label="Report period">{dateCal(RangeCalendar)}</RangeCalendar></DateRangePicker.Popover>
</DateRangePicker>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
