# ApprovalCard

Human-in-the-loop questions the agent asks before acting.

`window.BeautifulUI.ApprovalCard`. A Beautiful UI primitive (`components/primitives/ApprovalCard.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Example

```jsx
const { ApprovalCard } = window.BeautifulUI;

<ApprovalCard />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
