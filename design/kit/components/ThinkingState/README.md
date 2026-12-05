# ThinkingState

Expandable traces: steps, reasoning, search, coding.

`window.BeautifulUI.ThinkingState`. A Beautiful UI primitive (`components/primitives/ThinkingState.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Use

- Variants: Steps, Reasoning, Search, Coding.

## Example

```jsx
const { ThinkingState } = window.BeautifulUI;

<ThinkingState />
<ThinkingState variant="Reasoning" />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
