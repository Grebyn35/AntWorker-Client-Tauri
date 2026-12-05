# QrCode

A QR code drawn from a string, such as the address an authenticator app scans.

`window.BeautifulUI.QrCode`. An addition: plain React, with the encoding built in (ISO/IEC 18004, byte mode, every version and error correction level), so nothing is fetched and the value never leaves the page.

## Look

Dark modules in the light theme's `ink` on a white tile with `radius-card` and a hairline, with the standard four-module quiet zone inside the tile. The tile stays white in the dark theme, so a phone's camera can read it.

## Use

- `value` is the text to encode; `size` is the tile's side in px (160 by default).
- `level` is the error correction: `L`, `M` (default), `Q` or `H`. Higher survives more damage and makes a denser code.
- Keep it at 120px or more on screen for a long value, and always show the same value as text beside it for people who can't scan.
- It is an image: give it an `aria-label` that says what scanning it does.
- Never put it on a coloured or dark fill without its tile.

## Example

```jsx
const { QrCode, Typography } = window.BeautifulUI;
const uri = 'otpauth://totp/Northwind:ava%40northwind.io?secret=JBSWY3DPEHPK3PXP&issuer=Northwind';

<div className="flex items-center gap-4">
  <QrCode value={uri} aria-label="Scan to add Northwind to your authenticator app" />
  <div className="flex flex-col gap-1">
    <span className="text-[13px] text-ink-2">Or enter this key</span>
    <Typography type="code">JBSW Y3DP EHPK 3PXP</Typography>
  </div>
</div>
```

## Props

`value` (string), `size` (number, 160), `level` (`'L' | 'M' | 'Q' | 'H'`, `'M'`), `margin` (quiet-zone modules, 4), plus any `svg` attribute. A value too long for a QR code draws an empty tile.

## Provide

React (the host page's) and this system's `bundle.css`. The value is yours; the component brings the encoding and the tile.
