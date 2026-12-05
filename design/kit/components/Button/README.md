# Button

Beautiful UI's pill button: one filled `primary` per view, everything else quieter.

`window.BeautifulUI.Button`. A Beautiful UI original (`components/atoms/Button.tsx`), with one variant added by this system: `danger`. The kit's file is untouched; `danger` is its `primary` with the `bg-red` class, wrapped around it.

## Look

Always a pill (`radius-pill`). `primary` is an `ink` fill with `canvas` text and a 1px inner highlight; `secondary` is `surface` with `shadow-btn`; `ghost` a `hover-2` fill; `accent` and `success` are the only coloured fills for actions that build something; `danger` is a `red` fill with a white label, in both themes; `quiet` is transparent until hovered. Presses scale to 0.96.

## Use

- One `primary` (ink) action per view or dialog; the rest `secondary` or `quiet`.
- `accent` is for the single upsell or commit moment (Upgrade, Accept), `success` for approve/confirm in agent flows.
- `danger` is for the one action that destroys something and can't be put back (Delete workspace, Remove member), in the dialog that confirms it. It takes the place of that dialog's `primary`. The button that opens the dialog stays `secondary` or `quiet`.
- Sizes: `xs` 28px toolbar pill (12px, regular), `sm` 27px canonical action pill, `md` 36px default.
- Icons go before the label at 14px, stroke 1.8. Icon-only: add `aria-label` and use `quiet`.
- Need a button look on something that is not a Button (a Modal or Popover trigger)? Use `buttonVariants({ variant, size })` as its className.

## Example

```jsx
const { Button, Icons } = window.BeautifulUI;

<div className="flex flex-col gap-3">
  <div className="flex flex-wrap items-center gap-3"><Button variant="primary">Send</Button><Button variant="accent">Upgrade</Button><Button variant="secondary">Configure</Button><Button variant="ghost">Skip</Button><Button variant="success">Approve</Button><Button variant="danger">Delete workspace</Button><Button variant="quiet">Cancel</Button></div>
  <div className="flex flex-wrap items-center gap-3"><Button variant="primary" size="sm">Accept</Button><Button size="sm"><Icons.Plus />New project</Button><Button size="xs" variant="secondary"><Icons.Download />Export</Button><Button variant="primary" isDisabled>Disabled</Button></div>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
