# Icons

The icon set: 256 iconoir icons drawn at Beautiful UI's 16px and 1.8 stroke.

`window.BeautifulUI.Icons`. A curated set from iconoir (the kit's free icon dependency, MIT), wrapped to the kit's size and stroke.

## Look

Outline icons with round caps and joins, `currentColor`, so they take the text colour around them (`ink-2` or `ink-3` beside text, `ink` when active).

## Use

- `<Icons.Search />`; override `width`, `height` or `strokeWidth` as props.
- 14px inside sm/xs buttons, 15px in menu rows, 16px elsewhere.
- Icons are decorative by default (`aria-hidden`); pass `aria-label` when one stands alone.

## Example

```jsx
const { Icons, Button } = window.BeautifulUI;

<Button size="sm"><Icons.Plus width={14} height={14} />New project</Button>
<Icons.Search className="text-ink-3" />
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
