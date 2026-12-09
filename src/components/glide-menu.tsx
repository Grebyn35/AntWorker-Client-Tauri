// The highlight that glides between a list's rows: Beautiful UI's, from its commit `44a274e`
// (its file components/primitives/GlideMenu.tsx), which the sidebar's sections hold (ADR-0028).

import { type ReactNode, useRef, useState } from 'react';

/** What the gliding highlight takes: the rows, and the classes of its list and of the highlight. */
interface GlideMenuProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly highlightClassName?: string;
  /** What a row is, as a selector: the highlight moves to the row of what the pointer or focus is on. */
  readonly rowSelector?: string;
}

/** Where the highlight stands, from the top of the list, and how tall it is. */
interface Box {
  readonly top: number;
  readonly height: number;
}

/**
 * One highlight behind a list of rows, which glides to the row under the pointer and to the row
 * that has focus, and fades once neither is in the list.
 */
export function GlideMenu({
  children,
  className = '',
  highlightClassName = 'inset-x-0 rounded-[8px] bg-hover',
  rowSelector = '[data-menu-row]',
}: GlideMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [visible, setVisible] = useState(false);

  const moveTo = (target: EventTarget | null) => {
    const container = ref.current;
    if (!(target instanceof Element) || !container) {
      return;
    }
    const row = target.closest(rowSelector);
    if (!(row instanceof HTMLElement) || !container.contains(row)) {
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    setBox({ top: rowRect.top - containerRect.top, height: rowRect.height });
    setVisible(true);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the list follows the pointer and focus to place its highlight, and takes no action of its own
    // biome-ignore lint/a11y/useKeyWithMouseEvents: the highlight follows focus too, by `onFocusCapture`, which takes the focus of the rows inside the list
    <div
      ref={ref}
      onMouseOver={(event) => moveTo(event.target)}
      onMouseLeave={() => setVisible(false)}
      onFocusCapture={(event) => moveTo(event.target)}
      onBlurCapture={(event) => {
        if (!(event.relatedTarget instanceof Node && ref.current?.contains(event.relatedTarget))) {
          setVisible(false);
        }
      }}
      className={`group/glide-menu relative ${className}`}
    >
      <span
        aria-hidden={true}
        className={`pointer-events-none absolute ${highlightClassName}`}
        style={{
          top: box?.top ?? 0,
          height: box?.height ?? 0,
          opacity: box && visible ? 1 : 0,
          transition:
            'top 220ms cubic-bezier(0.23,1,0.32,1), height 220ms cubic-bezier(0.23,1,0.32,1), opacity 150ms ease',
        }}
      />
      {children}
    </div>
  );
}
