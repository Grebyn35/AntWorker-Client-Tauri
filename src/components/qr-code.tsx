// The QR code: the kit's, from its compiled script, which draws the code of a text on a light tile,
// with the encoding in `qr-matrix.ts`, so that nothing is fetched and the text never leaves the
// window (ADR-0028).

import { type SVGProps, useMemo } from 'react';
import { cn } from './cn';
import { type Level, qrMatrix } from './qr-matrix';
import { say } from './words';

/** What a QR code takes: the text that it encodes, and the properties of an `svg` element. */
export interface QrCodeProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** The text to encode. */
  readonly value: string;
  /** The tile's side, in pixels: 160 where it is not given. */
  readonly size?: number;
  /** How much of the code may be lost and still be read: `M` where it is not given. */
  readonly level?: Level;
  /** The quiet zone around the code, inside the tile, in modules: 4 where it is not given. */
  readonly margin?: number;
}

/**
 * The QR code of `value`, as an image, which a screen names by its `aria-label` with what scanning
 * it does, and which is named `QR code` where a screen names it not (COMPONENTS-025). A value that
 * no version of a QR code holds draws an empty tile (COMPONENTS-028).
 */
export function QrCode({ value, size = 160, level = 'M', margin = 4, className, ...props }: QrCodeProps) {
  const quiet = Math.max(0, margin);
  const drawn = useMemo(() => {
    const modules = qrMatrix(value, level);
    if (modules === null) {
      return { path: '', span: 21 + quiet * 2 };
    }
    const path = modules
      .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + quiet} ${y + quiet}h1v1h-1z` : '')))
      .join('');
    return { path, span: modules.length + quiet * 2 };
  }, [value, level, quiet]);
  return (
    <svg
      role="img"
      aria-label={say.qrCode}
      {...props}
      className={cn('qr-code', className)}
      width={size}
      height={size}
      viewBox={`0 0 ${drawn.span} ${drawn.span}`}
      shapeRendering="crispEdges"
    >
      <path d={drawn.path} fill="currentColor" />
    </svg>
  );
}
