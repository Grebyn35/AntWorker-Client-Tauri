# Accordion

Stacked sections that expand one at a time or several, for FAQs and grouped settings.

`window.BeautifulUI.Accordion`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Rows ruled by `line`, 14px medium titles, an `ink-3` chevron that rotates; `surface` variant puts the stack in a card.

## Use

- Keep panel content short.

## Example

```jsx
const { Accordion } = window.BeautifulUI;
const faq = [['What counts as a seat?', 'Every member and admin who has accepted an invite. Pending invites are free.'],
  ['Can I move a project to another workspace?', 'Yes — owners can transfer projects from the project settings.'],
  ['Where are audit logs kept?', 'For 365 days on the Team plan, exportable as CSV.']];

<div className="flex flex-col gap-3 w-[440px]">
  <Accordion defaultExpandedKeys={['0']}>
    {faq.map(([q, a], i) => (
      <Accordion.Item key={i} id={String(i)}><Accordion.Heading><Accordion.Trigger>{q}<Accordion.Indicator /></Accordion.Trigger></Accordion.Heading>
        <Accordion.Panel><Accordion.Body>{a}</Accordion.Body></Accordion.Panel></Accordion.Item>
    ))}
  </Accordion>
  <Accordion variant="surface">
    {faq.slice(0, 2).map(([q, a], i) => (
      <Accordion.Item key={i} id={String(i)}><Accordion.Heading><Accordion.Trigger>{q}<Accordion.Indicator /></Accordion.Trigger></Accordion.Heading>
        <Accordion.Panel><Accordion.Body>{a}</Accordion.Body></Accordion.Panel></Accordion.Item>
    ))}
  </Accordion>
</div>
```

## Parts

`Accordion.Item`, `Accordion.Trigger`, `Accordion.Panel`, `Accordion.Indicator`, `Accordion.Body`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
