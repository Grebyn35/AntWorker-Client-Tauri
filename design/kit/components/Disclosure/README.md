# Disclosure

A single section that expands and collapses.

`window.BeautifulUI.Disclosure`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

As an Accordion row, with an optional leading 16px icon.

## Use

- Use for advanced options under a form.

## Example

```jsx
const { Disclosure, Icons } = window.BeautifulUI;

<Disclosure className="w-[400px]" defaultExpanded>
  <Disclosure.Heading><Disclosure.Trigger><Icons.Lock />Advanced security<Disclosure.Indicator /></Disclosure.Trigger></Disclosure.Heading>
  <Disclosure.Content><Disclosure.Body>Require two-factor authentication and restrict sign-in to your company domain.</Disclosure.Body></Disclosure.Content>
</Disclosure>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
