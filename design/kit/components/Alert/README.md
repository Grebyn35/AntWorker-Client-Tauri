# Alert

An inline message about the state of something, with optional action.

`window.BeautifulUI.Alert`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A white card (`surface`, `shadow-card`), 13px semibold title and `ink-2` body; tone only in the 16px leading icon.

## Use

- Default for info, `success`, `warning`, `danger` tones.
- Give it an action when the person can fix the problem.

## Example

```jsx
const { Alert, Button } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[460px]">
  <Alert status="accent"><Alert.Indicator /><Alert.Content><Alert.Title>Two-factor authentication is available</Alert.Title><Alert.Description>Turn it on for everyone in Settings → Security.</Alert.Description></Alert.Content></Alert>
  <Alert status="success"><Alert.Indicator /><Alert.Content><Alert.Title>Export ready</Alert.Title><Alert.Description>audit-log-2026-12.csv has been emailed to you.</Alert.Description></Alert.Content></Alert>
  <Alert status="danger"><Alert.Indicator /><Alert.Content><Alert.Title>Payment failed</Alert.Title><Alert.Description>Update your card to keep your Team plan.</Alert.Description></Alert.Content><Button size="sm" variant="primary">Update card</Button></Alert>
</div>
```

## Parts

`Alert.Indicator`, `Alert.Content`, `Alert.Title`, `Alert.Description`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
