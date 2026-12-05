# Skeleton

Placeholder shapes while content loads.

`window.BeautifulUI.Skeleton`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`hover-2` blocks with a soft shimmer, shaped like what will appear.

## Use

- Match the real layout so nothing jumps when content arrives.

## Example

```jsx
const { Skeleton } = window.BeautifulUI;

<div className="flex w-[320px] items-center gap-3 rounded-card bg-surface p-3 shadow-card">
  <Skeleton className="size-9 rounded-full" /><div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
