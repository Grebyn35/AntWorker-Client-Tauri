# Chip

Beautiful UI's inline chip for code-like tokens and references in text.

`window.BeautifulUI.Chip`. A Beautiful UI original (`components/atoms/Chip.tsx`), unchanged.

## Look

JetBrains Mono 12px: `ink-2` on `inset`, or `accent-ink` on `accent-tint`, or `orange` on `orange-tint`; 6px radius.

## Use

- Use inside sentences for field names and values; for status use StatusPill.

## Example

```jsx
const { Chip } = window.BeautifulUI;

<p className="text-[14px]">Sorted by <Chip>updated_at</Chip>, filtered on <Chip tone="accent">status = active</Chip> and <Chip tone="orange">deleted_at</Chip>.</p>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
