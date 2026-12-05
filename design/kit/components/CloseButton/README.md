# CloseButton

The quiet 28px close control used in dialogs, drawers, sheets and toasts.

`window.BeautifulUI.CloseButton`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Transparent square, `radius-control`, `ink-3` cross that darkens to `ink` on a `hover` fill.

## Use

- Always pair with a visible title; give it `aria-label="Close"` when used on its own.

## Example

```jsx
const { CloseButton } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3"><CloseButton aria-label="Close" /><span className="text-[13px] text-ink-2">Quiet 28px square used in dialogs, sheets and toasts.</span></div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
