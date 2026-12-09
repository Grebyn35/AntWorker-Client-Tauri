// The toasts, whose region is the client's beside what HeroUI's part gives: it sits at the bottom
// right of the window (`Desk-01-Window.dc.html`), and takes no key of the app's own
// (`Desk-02-Keyboard.dc.html`). The other overlays are HeroUI's parts as they are, which the
// area's index file gives.

import { Toast as HeroToast, type ToastProviderProps } from '@heroui/react';

/**
 * The region that holds the toasts, mounted once: at the bottom right of the window, over
 * everything else, and with no key that moves focus to it, where HeroUI's has Alt and T
 * (COMPONENTS-018).
 */
function ToastProvider(props: ToastProviderProps) {
  return <HeroToast.Provider placement="bottom end" hotkey={[]} {...props} />;
}

/** A toast, with the parts of HeroUI's, but for the region, which is `ToastProvider`. */
export function Toast(props: Parameters<typeof HeroToast>[0]) {
  return <HeroToast {...props} />;
}
Toast.Provider = ToastProvider;
Toast.Content = HeroToast.Content;
Toast.Indicator = HeroToast.Indicator;
Toast.Title = HeroToast.Title;
Toast.Description = HeroToast.Description;
Toast.ActionButton = HeroToast.ActionButton;
Toast.CloseButton = HeroToast.CloseButton;
Toast.Queue = HeroToast.Queue;
Toast.toast = HeroToast.toast;
