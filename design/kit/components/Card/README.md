# Card

A content container with header, body and footer.

`window.BeautifulUI.Card`. An addition: behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts (same props and parts as HeroUI's API); every visual is drawn by this system's stylesheet in Beautiful UI's language. No HeroUI styles are loaded.

## Look

`surface`, `radius-card`, `shadow-card`, 16-20px padding. `secondary` is an `inset` nested card with a hairline.

## Use

- Title 14px semibold, description 12.5-13px `ink-2`.
- Don't nest more than one level; don't add coloured borders.

## Example

```jsx
const { Button, Card, Meter } = window.BeautifulUI;

<div className="flex flex-wrap items-center gap-3 items-start">
  <Card className="w-[300px]">
    <Card.Header><Card.Title>Team plan</Card.Title><Card.Description>5 of 10 seats used · renews 14 Dec</Card.Description></Card.Header>
    <Card.Content><Meter aria-label="Seats" value={50}><Meter.Track><Meter.Fill /></Meter.Track></Meter></Card.Content>
    <Card.Footer><Button size="sm" variant="primary">Add seats</Button><Button size="sm">View invoices</Button></Card.Footer>
  </Card>
  <Card variant="secondary" className="w-[220px]"><Card.Header><Card.Title>Nested card</Card.Title><Card.Description>Inset ground with a hairline, for cards inside cards.</Card.Description></Card.Header></Card>
</div>
```

## Parts

`Card.Header`, `Card.Title`, `Card.Description`, `Card.Content`, `Card.Footer`.

## Provide

React (the host page's) and this system's `bundle.css`. Content, state and handlers are yours; the component brings behaviour and look.
