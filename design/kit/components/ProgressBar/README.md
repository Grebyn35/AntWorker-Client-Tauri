# ProgressBar

Shows progress of a task, determinate or not.

`window.BeautifulUI.ProgressBar`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

As Meter: 6px `line` track, `ink` fill unless `color` says otherwise; indeterminate slides a short bar.

## Use

- Pair with a label saying what is happening.

## Example

```jsx
const { Label, ProgressBar } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];

<div className="flex flex-col gap-3 w-[300px]">
  <ProgressBar value={45}><Label>Importing members</Label><ProgressBar.Output /><ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track></ProgressBar>
  <ProgressBar isIndeterminate aria-label="Loading" color="accent"><ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track></ProgressBar>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
