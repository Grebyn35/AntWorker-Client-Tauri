# Tabs

Switches between views within a page.

`window.BeautifulUI.Tabs`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`primary`: a `field` pill track with the selected tab raised as a `surface` segment. `secondary`: plain labels with a 2px `ink` underline under the active one; inactive in `ink-2`.

## Use

- Use `primary` for 2-4 peer views in a card, `secondary` for page-level sections.

## Example

```jsx
const { Tabs } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];
const roles = [{ id: 'owner', name: 'Owner' }, { id: 'admin', name: 'Admin' }, { id: 'member', name: 'Member' }, { id: 'viewer', name: 'Viewer' }];

<div className="flex flex-col gap-3 w-[420px]">
  <Tabs defaultSelectedKey="general">
    <Tabs.ListContainer><Tabs.List aria-label="Settings">
      {['General', 'Members', 'Billing'].map(t => <Tabs.Tab key={t} id={t.toLowerCase()}>{t}<Tabs.Indicator /></Tabs.Tab>)}
    </Tabs.List></Tabs.ListContainer>
    <Tabs.Panel id="general" className="pt-1 text-[13px] text-ink-2">Workspace name, URL and default role.</Tabs.Panel>
    <Tabs.Panel id="members" className="pt-1 text-[13px] text-ink-2">Invite people and manage roles.</Tabs.Panel>
    <Tabs.Panel id="billing" className="pt-1 text-[13px] text-ink-2">Plan, seats and invoices.</Tabs.Panel>
  </Tabs>
  <Tabs defaultSelectedKey="activity" variant="secondary">
    <Tabs.ListContainer><Tabs.List aria-label="Project">
      {['Activity', 'Files', 'Audit log'].map(t => <Tabs.Tab key={t} id={t.toLowerCase().replace(' ', '-')}>{t}<Tabs.Indicator /></Tabs.Tab>)}
    </Tabs.List></Tabs.ListContainer>
    <Tabs.Panel id="activity" className="pt-1 text-[13px] text-ink-2">Latest changes across the project.</Tabs.Panel>
    <Tabs.Panel id="files" className="pt-1 text-[13px] text-ink-2">Uploaded files.</Tabs.Panel>
    <Tabs.Panel id="audit-log" className="pt-1 text-[13px] text-ink-2">Who changed what, and when.</Tabs.Panel>
  </Tabs>
</div>
```

## Parts

`Tabs.List`, `Tabs.Tab`, `Tabs.Separator`, `Tabs.Panel`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
