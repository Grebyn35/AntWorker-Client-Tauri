# EmptyState

What a list or page shows when there is nothing yet.

`window.BeautifulUI.EmptyState`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Centred: a 40px `inset` icon tile, 14px semibold title, 13px `ink-2` line, optional action.

## Use

- Say what will appear here and how to get it.

## Example

```jsx
const { EmptyState, Icons } = window.BeautifulUI;

<div className="w-[340px] rounded-card bg-surface shadow-card">
  <EmptyState>
    <span className="mb-2 inline-flex size-10 items-center justify-center rounded-card bg-inset text-ink-2 shadow-hairline"><Icons.Archive /></span>
    <span className="text-[14px] font-semibold text-ink">No archived projects</span>
    <span>Projects you archive show up here.</span>
  </EmptyState>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
