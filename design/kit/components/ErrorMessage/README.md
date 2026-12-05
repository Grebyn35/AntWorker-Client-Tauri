# ErrorMessage

A standalone error line for form-level problems.

`window.BeautifulUI.ErrorMessage`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

12px `red`, no icon.

## Use

- For field errors use FieldError inside the field.

## Example

```jsx
const { ErrorMessage } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[300px]">
  <ErrorMessage>We couldn’t save your changes. Check the fields marked in red.</ErrorMessage>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
