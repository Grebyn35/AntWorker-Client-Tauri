# SidebarNav

Beautiful UI's app sidebar: workspace switcher, primary nav, a searchable list of recent items and an upgrade footer.

`window.BeautifulUI.SidebarNav`. A Beautiful UI primitive (`components/primitives/SidebarNav.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Look

`canvas` ground, 14px medium items in `ink-2` (active `ink` on a `hover` fill), icons 16px, collapse to an icon rail with a spring.

## Use

- A demo with built-in content (it shows the kit's sample workspace); take its look for your own nav.
- For a sidebar with your own entries, use `Sidebar`: the same look and collapse as a component with parts.
- The kit's paid Central Icons are swapped for iconoir equivalents in this build.

## Example

```jsx
const { SidebarNav } = window.BeautifulUI;

<SidebarNav />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
