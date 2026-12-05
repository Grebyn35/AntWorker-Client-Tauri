# InputGroup

A field with fixed prefix or suffix text or icons, such as https:// or .app.

`window.BeautifulUI.InputGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

One field surface; prefix and suffix in `ink-3`, icons 16px, the input flush between them. Focus rings the whole group.

## Use

- Use `InputGroup.Prefix`, `InputGroup.Input`, `InputGroup.Suffix` inside a TextField.

## Example

```jsx
const { Icons, InputGroup, Label, TextField } = window.BeautifulUI;

<div className="flex flex-col gap-3 w-[300px]">
  <TextField name="email"><Label>Email</Label>
    <InputGroup><InputGroup.Prefix><Icons.Mail /></InputGroup.Prefix><InputGroup.Input placeholder="you@company.com" /></InputGroup>
  </TextField>
  <TextField name="domain" defaultValue="northwind"><Label>Domain</Label>
    <InputGroup><InputGroup.Prefix>https://</InputGroup.Prefix><InputGroup.Input /><InputGroup.Suffix>.app</InputGroup.Suffix></InputGroup>
  </TextField>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
