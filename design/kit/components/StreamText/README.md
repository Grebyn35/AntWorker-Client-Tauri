# StreamText

Text that streams in character by character with a soft blurred tail.

`window.BeautifulUI.StreamText`. A Beautiful UI original (`components/atoms/StreamText.tsx`), unchanged.

## Look

The tail blurs and fades in as it arrives; optional caret.

## Use

- `text`, `charsPerTick`, `tickMs`, `onDone`.

## Example

```jsx
const { StreamText } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

<p className="max-w-[420px] text-[14px] leading-6"><StreamText text="Your workspace has 5 active members, 2 pending invites and one suspended account." /></p>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
