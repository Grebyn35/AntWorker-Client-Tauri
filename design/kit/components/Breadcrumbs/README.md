# Breadcrumbs

Shows where a page sits in the hierarchy.

`window.BeautifulUI.Breadcrumbs`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

13px `ink-2` links separated by 14px `line-strong` chevrons; the current page in `ink`.

## Use

- Keep to the last 3-4 levels.

## Example

```jsx
const { Breadcrumbs } = window.BeautifulUI;

<Breadcrumbs><Breadcrumbs.Item href="#">Northwind</Breadcrumbs.Item><Breadcrumbs.Item href="#">Settings</Breadcrumbs.Item><Breadcrumbs.Item>Members</Breadcrumbs.Item></Breadcrumbs>
```

## Parts

`Breadcrumbs.Item`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
