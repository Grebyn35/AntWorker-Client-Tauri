// Whether the person asked the system for less motion, which the code reads where it waits for a motion to
// end: the stylesheet follows the setting by itself (UI-09).

/** Whether the system's setting that reduces motion is on, while which every change happens at once (UI-09). */
export function reducesMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
