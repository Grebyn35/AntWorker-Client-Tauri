# GlideMenu

The gliding hover highlight behind a list of rows, used by Beautiful UI's menus.

`window.BeautifulUI.GlideMenu`. A Beautiful UI original (`components/primitives/GlideMenu.tsx`), unchanged.

## Look

A `hover` pill that slides between rows instead of each row flashing.

## Use

- Wrap rows marked `data-menu-row`; the highlight follows pointer and keyboard.

## Example

```jsx
const { GlideMenu } = window.BeautifulUI;

<div className="w-[240px] rounded-[14px] bg-surface p-1.5 shadow-overlay">
  <GlideMenu>
    {['Profile', 'Workspace settings', 'Invite people', 'Sign out'].map(l => (
      <button key={l} data-menu-row type="button" className="relative z-10 flex h-9 w-full items-center rounded-[8px] px-2 text-left text-[13.5px] text-ink">{l}</button>
    ))}
  </GlideMenu>
</div>
```

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
