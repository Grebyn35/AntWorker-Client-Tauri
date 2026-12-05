# Typography

Text styles from the type scale as a component.

`window.BeautifulUI.Typography`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

h1 26px regular (titles are large and light), h2 20 semibold, h3 17 semibold, h4 14 semibold, h5 13 medium, h6 12 medium `ink-2`; body 14, body-sm 13, body-xs 12; code in JetBrains Mono on `inset`.

## Use

- Use `type` for the style and `color="muted"` for `ink-2`.

## Example

```jsx
const { Typography } = window.BeautifulUI;
const roles = [{ id: 'owner', name: 'Owner' }, { id: 'admin', name: 'Admin' }, { id: 'member', name: 'Member' }, { id: 'viewer', name: 'Viewer' }];

<div className="flex flex-col gap-3 w-[460px] gap-2">
  <Typography type="h1">Workspace settings</Typography>
  <Typography type="h3">Members</Typography>
  <Typography type="body">Invite people to collaborate. Admins can manage roles and billing.</Typography>
  <Typography type="body-sm" color="muted">Secondary text gets colour, not weight.</Typography>
  <Typography type="code">trace_id=7f3a9c</Typography>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
