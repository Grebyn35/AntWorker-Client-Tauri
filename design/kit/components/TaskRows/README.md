# TaskRows

Agent tasks as expandable rows with status and counts.

`window.BeautifulUI.TaskRows`. A Beautiful UI primitive (`components/primitives/TaskRows.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Use

- Variants: Capsules, List.

## Example

```jsx
const { TaskRows } = window.BeautifulUI;

<TaskRows />
<TaskRows variant="List" />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
