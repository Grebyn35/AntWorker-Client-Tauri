# SegmentedControl

Beautiful UI's segmented switch for 2-4 short options.

`window.BeautifulUI.SegmentedControl`. A Beautiful UI original (`components/atoms/SegmentedControl.tsx`), unchanged.

## Look

`field` track, the selected option a raised white segment that slides between positions.

## Use

- Controlled: `options`, `value`, `onChange`.
- Use for view modes and time ranges; for page sections use Tabs.

## Example

```jsx
const { SegmentedControl } = window.BeautifulUI;

function SegmentedControlExample() {
  const [v, setV] = R.useState('Week'); return <SegmentedControl options={['Day', 'Week', 'Month']} value={v} onChange={setV} />;
}
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
