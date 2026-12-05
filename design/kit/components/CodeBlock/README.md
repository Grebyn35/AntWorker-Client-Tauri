# CodeBlock

A code or diff block with line numbers and copy.

`window.BeautifulUI.CodeBlock`. A Beautiful UI primitive (`components/primitives/CodeBlock.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Use

- Variants: Code, Diff.

## Example

```jsx
const { CodeBlock } = window.BeautifulUI;

<CodeBlock />
<CodeBlock variant="Diff" />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
