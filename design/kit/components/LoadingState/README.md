# LoadingState

Pixel-grid loader with shimmer and elapsed time.

`window.BeautifulUI.LoadingState`. A Beautiful UI primitive (`components/primitives/LoadingState.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Use

- Variants: Drive, Dots, Orbit, Surfer.

## Example

```jsx
const { LoadingState } = window.BeautifulUI;

<LoadingState />
<LoadingState variant="Dots" />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
