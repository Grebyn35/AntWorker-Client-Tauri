# Calendar

A month grid for picking a date.

`window.BeautifulUI.Calendar`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

32px cells, 13px tabular numbers; today in `accent-ink`, the selection an `accent` fill with white text; outside days `ink-3`.

## Use

- Header shows month and year with quiet prev/next buttons.

## Example

```jsx
const { Calendar, parseDate } = window.BeautifulUI;
const dateCal = (Cal) => (
  <>
    <Cal.Header><Cal.YearPickerTrigger><Cal.YearPickerTriggerHeading /><Cal.YearPickerTriggerIndicator /></Cal.YearPickerTrigger><Cal.NavButton slot="previous" /><Cal.NavButton slot="next" /></Cal.Header>
    <Cal.Grid><Cal.GridHeader>{(d) => <Cal.HeaderCell>{d}</Cal.HeaderCell>}</Cal.GridHeader><Cal.GridBody>{(date) => <Cal.Cell date={date} />}</Cal.GridBody></Cal.Grid>
    <Cal.YearPickerGrid><Cal.YearPickerGridBody>{({ year }) => <Cal.YearPickerCell year={year} />}</Cal.YearPickerGridBody></Cal.YearPickerGrid>
  </>
);

<div className="w-fit rounded-card bg-surface p-3 shadow-card"><Calendar aria-label="Due date" defaultValue={parseDate('2026-12-10')}>{dateCal(Calendar)}</Calendar></div>
```

## Parts

`Calendar.CellRenderProps`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
