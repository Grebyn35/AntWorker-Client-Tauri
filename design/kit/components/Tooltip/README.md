# Tooltip

A short label on hover or focus, for icon buttons and truncated text.

`window.BeautifulUI.Tooltip`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Beautiful UI's dark tooltip: `tooltip-bg` fill, `tooltip-fg` 11.5px text, 1px `tooltip-border`, 8px radius, in both themes.

## Use

- One short phrase; never put actions or essential info in a tooltip.

## Example

```jsx
const { Icons, Tooltip } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3">
  <Tooltip delay={0}><Tooltip.Trigger className="primitive-icon-button text-ink-2 hover:bg-hover" aria-label="Copy link"><Icons.Copy /></Tooltip.Trigger><Tooltip.Content>Copy link</Tooltip.Content></Tooltip>
  <Tooltip delay={0}><Tooltip.Trigger className="primitive-icon-button text-ink-2 hover:bg-hover" aria-label="Download"><Icons.Download /></Tooltip.Trigger><Tooltip.Content>Download CSV</Tooltip.Content></Tooltip>
</div>
```

## Parts

`Tooltip.Content`, `Tooltip.Trigger`, `Tooltip.Arrow`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
