# Popover

A small floating panel anchored to a trigger, for details and light forms.

`window.BeautifulUI.Popover`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`surface`, `radius-window`, `shadow-overlay`, 12-16px padding; pops in over 180ms.

## Use

- Keep it to a heading and a few lines or controls; no scrolling content.

## Example

```jsx
const { Popover, buttonVariants } = window.BeautifulUI;

<Popover>
  <Popover.Trigger className={buttonVariants({ variant: 'secondary', size: 'md' })}>Plan details</Popover.Trigger>
  <Popover.Content className="max-w-64" placement="bottom start"><Popover.Dialog>
    <Popover.Heading>Team plan</Popover.Heading>
    <p className="text-[13px] text-ink-2">5 of 10 seats used. Renews on 14 December.</p>
  </Popover.Dialog></Popover.Content>
</Popover>
```

## Parts

`Popover.Content`, `Popover.Dialog`, `Popover.Trigger`, `Popover.Arrow`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
