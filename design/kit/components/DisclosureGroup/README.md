# DisclosureGroup

A set of Disclosures that can open independently.

`window.BeautifulUI.DisclosureGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

As Accordion.

## Use

- Use for long settings pages.

## Example

```jsx
const { Disclosure, DisclosureGroup } = window.BeautifulUI;

<DisclosureGroup className="w-[400px]" defaultExpandedKeys={['general']}>
  {[['general', 'General', 'Name, URL and logo.'], ['security', 'Security', 'Two-factor authentication and sessions.'], ['danger', 'Danger zone', 'Transfer or delete this workspace.']].map(([id, t, b]) => (
    <Disclosure key={id} id={id}><Disclosure.Heading><Disclosure.Trigger>{t}<Disclosure.Indicator /></Disclosure.Trigger></Disclosure.Heading>
      <Disclosure.Content><Disclosure.Body>{b}</Disclosure.Body></Disclosure.Content></Disclosure>
  ))}
</DisclosureGroup>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
