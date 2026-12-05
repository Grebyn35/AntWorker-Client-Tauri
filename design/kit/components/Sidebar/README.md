# Sidebar

An app sidebar that takes your own entries: a workspace control, sections of items, a footer with the account and an action, and a collapse to an icon rail.

`window.BeautifulUI.Sidebar`. An addition: the look, the widths and the collapse motion are the kit's `SidebarNav`, rebuilt as a component with parts. `SidebarNav` itself stays as the kit ships it, a demo with built-in content; use `Sidebar` whenever the entries are yours. Plain React, with the kit's `GlideMenu`, `Avatar` and `Icons` and this system's `Badge` inside.

## Look

224px on `canvas`. 32px rows on an 8px radius, 14px medium labels in `ink-2` with 16px icons; the current row is `ink` on a `hover-2` fill, which it always keeps, and a `hover-2` highlight glides between rows, the same fill the collapse button, the workspace and account controls and the action take on hover. Section labels are 12.5px medium. Collapsed, it is a 52px rail of icons: labels fade and slide out over 180ms while the width eases over 280ms. The rail keeps the workspace's tile at the top, with the collapse button under it. A footer action is a 32px icon button beside the account; its count is the system's `Badge` at 14px, `ink` on `canvas`.

## Use

- Place it in a flex row beside the page, the usual app shell: it fills the row's height. Anywhere else, give it a height.
- Put what belongs to the current workspace at the top, what spans workspaces after a `Sidebar.Spacer`, and the person in `Sidebar.Footer`.
- Mark one item `current`. An item with `href` is a link; without it, a button.
- `icon` takes an icon's name from `Icons` ("Group") or an element. Give every item an icon if the sidebar can collapse: the rail shows nothing else.
- `count` is a quiet number or short text at the end of a row.
- `Sidebar.Action` goes in the footer after the account, for the one thing that follows the person everywhere, such as a notifications bell. Give it an `aria-label` that says the count ("Notifications, 2 waiting"). With an action there, pass `chevron={false}` to the account so the three dots make room.
- On the rail the workspace control shrinks to its tile and still opens what it opens, so the switcher stays one click away; its name becomes the tile's title. The collapse button glides to sit under the tile, and section labels close up. With a labelled first section the rows hold still as it folds; with an unlabelled one they move down by 28px.
- On the rail the action glides to sit above the avatar, so its count stays in view. One action is the intent: with more, only the last stays on the rail.
- The action's count pops in when it first appears, as a menu does. A count that only changes does not move.
- Collapse is uncontrolled with `defaultCollapsed`, or controlled with `collapsed` and `onCollapsedChange`. Leave out `Sidebar.CollapseButton` for a sidebar that never collapses.
- To open a menu from the workspace or account control, give a `Dropdown.Trigger` the control's class and put the label part inside (second example). The same goes for a `Popover.Trigger` with `className="sidebar__action"` and a `Sidebar.ActionLabel` inside.
- Section labels and counts are `ink-2`, not the kit's `ink-3`, so they pass 4.5:1.

## Example

```jsx
const { Sidebar } = window.BeautifulUI;

<div className="flex h-[520px]">
  <Sidebar>
    <Sidebar.Header>
      <Sidebar.Workspace name="Northwind" />
      <Sidebar.CollapseButton />
    </Sidebar.Header>
    <Sidebar.Section aria-label="Workspace">
      <Sidebar.Item icon="Group" href="#members" current>Members</Sidebar.Item>
      <Sidebar.Item icon="Folder" href="#files">Files</Sidebar.Item>
      <Sidebar.Item icon="ClipboardCheck" href="#audit">Audit log</Sidebar.Item>
      <Sidebar.Item icon="Settings" href="#settings">Settings</Sidebar.Item>
    </Sidebar.Section>
    <Sidebar.Spacer />
    <Sidebar.Footer>
      <Sidebar.Account name="Ava Lindqvist" chevron={false} />
      <Sidebar.Action icon="Bell" count={2} aria-label="Notifications, 2 waiting" />
    </Sidebar.Footer>
  </Sidebar>
</div>
```

A workspace menu, and a labelled section:

```jsx
const { Sidebar, Dropdown, Label, Icons } = window.BeautifulUI;

<Sidebar>
  <Sidebar.Header>
    <Dropdown>
      <Dropdown.Trigger className="sidebar__workspace" aria-label="Switch workspace">
        <Sidebar.WorkspaceLabel name="Northwind" />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom start">
        <Dropdown.Menu>
          <Dropdown.Item id="northwind" textValue="Northwind"><Label>Northwind</Label></Dropdown.Item>
          <Dropdown.Item id="new" textValue="Create workspace"><Icons.Plus /><Label>Create workspace</Label></Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  </Sidebar.Header>
  <Sidebar.Section label="Account">
    <Sidebar.Item icon="User" href="#profile" current>Profile</Sidebar.Item>
    <Sidebar.Item icon="Lock" href="#security">Security</Sidebar.Item>
  </Sidebar.Section>
</Sidebar>
```

## Parts

`Sidebar.Header`, `Sidebar.Workspace`, `Sidebar.WorkspaceLabel`, `Sidebar.CollapseButton`, `Sidebar.Content`, `Sidebar.Section`, `Sidebar.Item`, `Sidebar.Spacer`, `Sidebar.Footer`, `Sidebar.Account`, `Sidebar.AccountLabel`, `Sidebar.Action`, `Sidebar.ActionLabel`.

- `Sidebar`: `collapsed`, `defaultCollapsed`, `onCollapsedChange(collapsed)`. Renders an `aside`; its width is `--sidebar-width` (224px) and its rail `--sidebar-rail-width` (52px).
- `Sidebar.Workspace`: `name`, `monogram` (the name's first letter by default), `src` (a picture in place of the monogram), `placeholder` (a dashed tile and muted name, for when there is no workspace), `chevron`. On the rail it shows the tile alone.
- `Sidebar.Section`: `label` (shown above the rows) or `aria-label` alone. With either it is a `nav`.
- `Sidebar.Item`: `icon`, `href`, `current`, `count`.
- `Sidebar.Content`: a scrolling region for long lists; sections placed after it stay at the bottom.
- `Sidebar.Account`: `name`, `initials` (from the name by default), `src`, `chevron` (the three dots; on by default).
- `Sidebar.Action`: `icon`, `count` (absent, empty or 0 draws no badge), `color` (the Badge's `danger`, `accent` or `success`; `ink` by default, which keeps the number at 4.5:1).

## Provide

React (the host page's) and this system's `bundle.css`. The entries, the current item and what each control opens are yours; the component brings the look, the collapse and the keyboard focus order.
