# TagGroup

A set of tags for filters or removable labels.

`window.BeautifulUI.TagGroup`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

26px chips: `inset` with hairline ring; selected take `accent-tint` and `accent-ink`; removable tags show a small cross.

## Use

- Use `selectionMode` for filter chips and `onRemove` for removable ones.

## Example

```jsx
const { Tag, TagGroup } = window.BeautifulUI;

<div className="flex flex-col gap-3">
  <TagGroup aria-label="Filters" selectionMode="multiple" defaultSelectedKeys={['active']}>
    <TagGroup.List><Tag id="active">Active</Tag><Tag id="invited">Invited</Tag><Tag id="suspended">Suspended</Tag><Tag id="owners">Owners</Tag></TagGroup.List>
  </TagGroup>
  <TagGroup aria-label="Labels" onRemove={() => {}}>
    <TagGroup.List><Tag id="design">Design</Tag><Tag id="backend">Backend</Tag><Tag id="infra">Infra</Tag></TagGroup.List>
  </TagGroup>
</div>
```

## Parts

`TagGroup.List`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
