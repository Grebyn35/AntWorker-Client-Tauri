# RadioGroup

A labelled group of radios for choosing exactly one option.

`window.BeautifulUI.RadioGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

18px circles with a hairline border; selected fills `accent` with a white dot. Descriptions sit under each label in 12px `ink-2`.

## Use

- Use when the options need explaining; for short view switches use SegmentedControl.

## Example

```jsx
const { Description, Label, Radio, RadioGroup } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

<RadioGroup defaultValue="member" name="role">
  <Label>Default role for new members</Label>
  {[['admin', 'Admin', 'Can manage members and settings.'], ['member', 'Member', 'Can create and edit projects.'], ['viewer', 'Viewer', 'Read-only access.']].map(([v, l, d]) => (
    <Radio key={v} value={v}><Radio.Content><Radio.Control><Radio.Indicator /></Radio.Control>{l}</Radio.Content><Description>{d}</Description></Radio>
  ))}
</RadioGroup>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
