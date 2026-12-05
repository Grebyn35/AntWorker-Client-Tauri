# ToggleButtonGroup

A set of toggle buttons drawn as Beautiful UI's segmented track, single or multiple selection.

`window.BeautifulUI.ToggleButtonGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

The FineTune segmented control: a `field` track with the selected segment raised as a white `surface` pill on `shadow-btn`. The `detached` variant spaces the buttons apart as separate pills.

## Use

- `selectionMode="single"` for view switches (List / Board / Calendar), `multiple` for filters.
- For a simple controlled string switch, SegmentedControl is lighter.

## Example

```jsx
const { ToggleButton, ToggleButtonGroup } = window.BeautifulUI;

<div className="flex flex-col gap-3">
  <ToggleButtonGroup aria-label="View" selectionMode="single" defaultSelectedKeys={['list']} disallowEmptySelection>
    <ToggleButton id="list">List</ToggleButton><ToggleButton id="board">Board</ToggleButton><ToggleButton id="calendar">Calendar</ToggleButton>
  </ToggleButtonGroup>
  <ToggleButtonGroup aria-label="Filters" selectionMode="multiple" isDetached defaultSelectedKeys={['mine']}>
    <ToggleButton id="mine" size="sm">Assigned to me</ToggleButton><ToggleButton id="open" size="sm">Open</ToggleButton><ToggleButton id="overdue" size="sm">Overdue</ToggleButton>
  </ToggleButtonGroup>
</div>
```

## Parts

`ToggleButtonGroup.Separator`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
