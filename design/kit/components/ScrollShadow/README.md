# ScrollShadow

A scroll container that fades its edges when there is more to scroll.

`window.BeautifulUI.ScrollShadow`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A mask fade at the scrolling edges, no visible scrollbar chrome.

## Use

- Give it a max height.

## Example

```jsx
const { ScrollShadow, TextRow } = window.BeautifulUI;

<div className="w-[320px] rounded-card bg-surface shadow-card">
  <ScrollShadow className="max-h-[180px] p-3">
    <div className="flex flex-col divide-y divide-line">{['Ava changed the workspace name', 'Omar invited lena@northwind.io', 'Kai was suspended', 'Billing email updated', 'Two-factor enforced', 'Project “Atlas” archived', 'API key rotated', 'Ava exported the audit log'].map((t, i) => <TextRow key={i} label={t} value="" meta={`${i + 2}h ago`} />)}</div>
  </ScrollShadow>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
