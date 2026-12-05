# Kbd

A keyboard key or shortcut.

`window.BeautifulUI.Kbd`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

JetBrains Mono 11.5px `ink-2` on `inset` with a hairline ring, 20px tall, `radius-chip`.

## Use

- Show the platform's modifier (⌘ on macOS).

## Example

```jsx
const { Kbd } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3">
  <Kbd><Kbd.Abbr keyValue="command" /><Kbd.Content>K</Kbd.Content></Kbd>
  <Kbd><Kbd.Abbr keyValue="shift" /><Kbd.Abbr keyValue="command" /><Kbd.Content>P</Kbd.Content></Kbd>
  <span className="text-[13px] text-ink-2">Press <Kbd><Kbd.Content>Esc</Kbd.Content></Kbd> to close</span>
</div>
```

## Parts

`Kbd.Abbr`, `Kbd.Key`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
