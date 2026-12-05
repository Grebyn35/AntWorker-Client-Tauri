# PromptBar

A prompt input with attachments, model picker and voice.

`window.BeautifulUI.PromptBar`. A Beautiful UI primitive (`components/primitives/PromptBar.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Use

- Variants: Rounded, Pill.

## Example

```jsx
const { PromptBar } = window.BeautifulUI;

<PromptBar />
<PromptBar variant="Pill" />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
