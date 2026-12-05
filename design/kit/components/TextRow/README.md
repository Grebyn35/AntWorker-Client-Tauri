# TextRow

A label-value row for key facts in a card.

`window.BeautifulUI.TextRow`. A Beautiful UI original (`components/atoms/TextRow.tsx`), unchanged.

## Look

14px `ink-2` label left; 14px medium tabular `ink` value right with optional 13px `ink-3` meta; 44px min height.

## Use

- Use in summaries and side panels.

## Example

```jsx
const { TextRow } = window.BeautifulUI;

<div className="flex w-[340px] flex-col divide-y divide-line rounded-card bg-surface px-3 shadow-card">
  <TextRow label="Plan" value="Team" meta="annual" /><TextRow label="Seats" value="5 of 10" /><TextRow label="Storage" value="6.2 GB" meta="of 10 GB" />
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
