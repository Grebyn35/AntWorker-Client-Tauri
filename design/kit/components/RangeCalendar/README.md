# RangeCalendar

A month grid for picking a date range.

`window.BeautifulUI.RangeCalendar`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

As Calendar, with the span in `accent-tint`.

## Use

- Use inside DateRangePicker or on its own in a panel.

## Example

```jsx
const { RangeCalendar, parseDate } = window.BeautifulUI;
const dateCal = (Cal) => (
  <>
    <Cal.Header><Cal.YearPickerTrigger><Cal.YearPickerTriggerHeading /><Cal.YearPickerTriggerIndicator /></Cal.YearPickerTrigger><Cal.NavButton slot="previous" /><Cal.NavButton slot="next" /></Cal.Header>
    <Cal.Grid><Cal.GridHeader>{(d) => <Cal.HeaderCell>{d}</Cal.HeaderCell>}</Cal.GridHeader><Cal.GridBody>{(date) => <Cal.Cell date={date} />}</Cal.GridBody></Cal.Grid>
    <Cal.YearPickerGrid><Cal.YearPickerGridBody>{({ year }) => <Cal.YearPickerCell year={year} />}</Cal.YearPickerGridBody></Cal.YearPickerGrid>
  </>
);

<div className="w-fit rounded-card bg-surface p-3 shadow-card"><RangeCalendar aria-label="Leave" defaultValue={{ start: parseDate('2026-12-08'), end: parseDate('2026-12-12') }}>{dateCal(RangeCalendar)}</RangeCalendar></div>
```

## Parts

`RangeCalendar.CellRenderProps`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
