# StreamingText

Streamed answer with inline sources, actions and follow-ups.

`window.BeautifulUI.StreamingText`. A Beautiful UI primitive (`components/primitives/StreamingText.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Example

```jsx
const { StreamingText } = window.BeautifulUI;

<StreamingText />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
