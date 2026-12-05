# Table

An accessible data table with sorting and selection, in Beautiful UI's records style.

`window.BeautifulUI.Table`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

A card (`surface`, `radius-card`, `shadow-card`); 35px rows ruled by `line`; 12.5px `ink-2` headers over a `line-strong` rule; rows glide to `hover`.

## Use

- Use Avatar + name in the first column, StatusPill or Chip for status, tabular numbers for figures.
- For spreadsheet-like editing see RecordsTable.
- A row that arrives while the person watches takes `motion-row-in`. One that leaves takes `motion-row-out`, and is removed 400ms later, once it has faded and its gap has closed.

## Example

```jsx
const { Avatar, StatusPill, Table } = window.BeautifulUI;
const members = [
  { id: 'ava', name: 'Ava Lindqvist', email: 'ava@northwind.io', role: 'Owner', status: 'Active' },
  { id: 'omar', name: 'Omar Haddad', email: 'omar@northwind.io', role: 'Admin', status: 'Active' },
  { id: 'lena', name: 'Lena Fischer', email: 'lena@northwind.io', role: 'Member', status: 'Invited' },
  { id: 'kai', name: 'Kai Nakamura', email: 'kai@northwind.io', role: 'Member', status: 'Suspended' },
];
const statusTone = { Active: 'green', Invited: 'accent', Suspended: 'red' };

<Table className="w-[600px]">
  <Table.ScrollContainer>
    <Table.Content aria-label="Members" selectionMode="multiple">
      <Table.Header>
        <Table.Column isRowHeader>Name</Table.Column><Table.Column>Email</Table.Column><Table.Column>Role</Table.Column><Table.Column>Status</Table.Column>
      </Table.Header>
      <Table.Body>
        {members.map(m => (
          <Table.Row key={m.id} id={m.id}>
            <Table.Cell><span className="inline-flex items-center gap-2"><Avatar size="sm"><Avatar.Fallback color="accent">{m.name.split(' ').map(s => s[0]).join('')}</Avatar.Fallback></Avatar>{m.name}</span></Table.Cell>
            <Table.Cell><span className="text-ink-2">{m.email}</span></Table.Cell>
            <Table.Cell>{m.role}</Table.Cell>
            <Table.Cell><StatusPill tone={statusTone[m.status]}>{m.status}</StatusPill></Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Content>
  </Table.ScrollContainer>
</Table>
```

## Parts

`Table.ScrollContainer`, `Table.Content`, `Table.Header`, `Table.Column`, `Table.Body`, `Table.Row`, `Table.Cell`, `Table.SortableColumnHeader`, `Table.Footer`, `Table.ColumnResizer`, `Table.ResizableContainer`, `Table.LoadMore`, `Table.LoadMoreContent`, `Table.Collection`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
