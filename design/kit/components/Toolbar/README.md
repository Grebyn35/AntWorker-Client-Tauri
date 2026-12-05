# Toolbar

A floating row of related actions, like a text-formatting bar or a selection bar.

`window.BeautifulUI.Toolbar`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A white pill on `shadow-overlay` with 4px padding; groups separated by short `line` rules.

## Use

- Hold ToggleButtons, Buttons (`quiet`, `xs`/`sm`) and Separators.
- Use for transient, contextual actions; persistent page actions belong in the header.

## Example

```jsx
const { Button, Icons, Separator, ToggleButton, ToggleButtonGroup, Toolbar } = window.BeautifulUI;

<Toolbar aria-label="Text formatting">
  <ToggleButtonGroup aria-label="Style" selectionMode="multiple" defaultSelectedKeys={['bold']}>
    <ToggleButton isIconOnly aria-label="Bold" id="bold"><Icons.Bold /></ToggleButton>
    <ToggleButton isIconOnly aria-label="Italic" id="italic"><Icons.Italic /></ToggleButton>
    <ToggleButton isIconOnly aria-label="Underline" id="underline"><Icons.Underline /></ToggleButton>
  </ToggleButtonGroup>
  <Separator orientation="vertical" />
  <Button variant="quiet" size="sm"><Icons.Copy />Copy</Button>
  <Button variant="primary" size="sm">Publish</Button>
</Toolbar>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
