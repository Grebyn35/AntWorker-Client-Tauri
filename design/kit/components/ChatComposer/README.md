# ChatComposer

A chat panel with tabs, tool traces and a composer.

`window.BeautifulUI.ChatComposer`. A Beautiful UI primitive (`components/primitives/ChatComposer.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Example

```jsx
const { ChatComposer } = window.BeautifulUI;

<ChatComposer />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
