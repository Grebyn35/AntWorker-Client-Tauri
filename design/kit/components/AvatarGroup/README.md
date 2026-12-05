# AvatarGroup

Overlapping avatars with a +N count.

`window.BeautifulUI.AvatarGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

Each avatar clipped by a 2px seam where the next overlaps, so it reads on any background.

## Use

- Show 3-5 and the count.

## Example

```jsx
const { Avatar, AvatarGroup } = window.BeautifulUI;

<AvatarGroup>{[['AL', 'accent'], ['OH', 'success'], ['LF', 'warning'], ['KN', 'default']].map(([i, c]) => <Avatar key={i}><Avatar.Fallback color={c}>{i}</Avatar.Fallback></Avatar>)}<AvatarGroup.Count>+6</AvatarGroup.Count></AvatarGroup>
```

## Parts

`AvatarGroup.Count`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
