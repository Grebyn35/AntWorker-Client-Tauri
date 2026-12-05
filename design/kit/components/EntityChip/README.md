# EntityChip

A person or object reference shown inline as a monogram and name.

`window.BeautifulUI.EntityChip`. A Beautiful UI original (`components/atoms/EntityChip.tsx`), unchanged.

## Look

A `field` pill with a hairline, a 16px coloured `Monogram` (9px white initials) and the name in 12px medium `ink`.

## Use

- `Monogram` is exported too, for avatar-like initials on their own.

## Example

```jsx
const { EntityChip } = window.BeautifulUI;

<p className="max-w-[420px] text-[14px] leading-7">Assigned to <EntityChip name="Ava Lindqvist" color="#3b82f6" /> for <EntityChip name="Northwind" color="#e08a3c" /> with <EntityChip name="Omar Haddad" color="#22a06b" /> reviewing.</p>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
