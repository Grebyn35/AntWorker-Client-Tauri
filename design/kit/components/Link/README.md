# Link

An inline text link.

`window.BeautifulUI.Link`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Medium `ink` text with a 1px `line-strong` underline (3px offset) that darkens to the text colour on hover.

## Use

- Use for navigation; use a Button for actions.

## Example

```jsx
const { Link } = window.BeautifulUI;

<p className="text-[14px] text-ink">By continuing you agree to the <Link href="#">Terms of service</Link>. Read the <Link href="#" target="_blank">changelog<Link.Icon /></Link>.</p>
```

## Parts

`Link.Icon`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
