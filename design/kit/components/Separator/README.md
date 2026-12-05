# Separator

A 1px rule between groups of content.

`window.BeautifulUI.Separator`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`line`, horizontal or vertical.

## Use

- Prefer spacing first; use a rule only when groups touch.

## Example

```jsx
const { Separator } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[320px]"><p className="text-[13px]">Profile</p><Separator /><div className="flex flex-wrap items-center gap-3 h-5 text-[13px] text-ink-2">Members<Separator orientation="vertical" />Billing<Separator orientation="vertical" />Audit log</div></div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
