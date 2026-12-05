# InputOTP

Separate slots for a one-time code, with optional grouping.

`window.BeautifulUI.InputOTP`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

36x40 slots on the field surface; the active slot takes the `accent` focus ring; groups split by a short `ink-3` dash.

## Use

- Pair with a Description saying where the code was sent.

## Example

```jsx
const { InputOTP, Label } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[300px]">
  <Label>Verification code</Label>
  <InputOTP maxLength={6}>
    <InputOTP.Group><InputOTP.Slot index={0} /><InputOTP.Slot index={1} /><InputOTP.Slot index={2} /></InputOTP.Group>
    <InputOTP.Separator />
    <InputOTP.Group><InputOTP.Slot index={3} /><InputOTP.Slot index={4} /><InputOTP.Slot index={5} /></InputOTP.Group>
  </InputOTP>
  <p className="text-[12px] text-ink-2">Sent to ava@northwind.io</p>
</div>
```

## Parts

`InputOTP.Group`, `InputOTP.Slot`, `InputOTP.Separator`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
