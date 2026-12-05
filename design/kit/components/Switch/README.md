# Switch

Beautiful UI's on/off switch for settings that apply immediately.

`window.BeautifulUI.Switch`. A Beautiful UI original (`components/atoms/Switch.tsx`), unchanged.

## Look

A pill track: `ink` when on (not accent), `line-strong` when off, with a knob that springs across. The knob is white when off and `canvas` when on: the same near-white in light, and dark in the dark theme, where the track is light. The kit's knob was white in both states and could not be seen on the track in dark; this system's stylesheet sets the on colour, and the component itself is unchanged.

## Use

- Takes `checked`, `onChange(bool)` and an optional inline `label`.
- Use for settings that take effect at once; inside a form that saves later, use a Checkbox.

## Example

```jsx
const { Switch } = window.BeautifulUI;

function SwitchExample() {
  const [a, setA] = R.useState(true); const [b, setB] = R.useState(false);
  return (
    <div className="flex w-[320px] flex-col divide-y divide-line rounded-card bg-surface px-3 shadow-card">
      <label className="flex min-h-11 items-center justify-between gap-4 py-2 text-sm"><span>Email notifications</span><Switch checked={a} onChange={setA} label="Email notifications" /></label>
      <label className="flex min-h-11 items-center justify-between gap-4 py-2 text-sm"><span>Require two-factor</span><Switch checked={b} onChange={setB} label="Require two-factor" /></label>
    </div>
  );
}
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
