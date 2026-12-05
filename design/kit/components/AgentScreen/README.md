# AgentScreen

A live view of an agent's screen with controls and timer.

`window.BeautifulUI.AgentScreen`. A Beautiful UI primitive (`components/primitives/AgentScreen.tsx`): a self-contained demo that renders its own sample content (the kit's ice-cream shop data). Render it as is to show the pattern, pass `variant` where listed, and rebuild the same look around your data when you need real content.

## Use

- Variants: Working, Loading.
- Its placeholder screen is a neutral drawn desktop in this build.

## Example

```jsx
const { AgentScreen } = window.BeautifulUI;

<AgentScreen />
<AgentScreen variant="Loading" />
```

## Provide

React (the host page's) and this system's `bundle.css`. Nothing else: content is built in.
