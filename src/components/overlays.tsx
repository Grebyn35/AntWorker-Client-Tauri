// The overlays whose parts the client writes over: the toasts, whose region sits at the bottom
// right of the window (`Desk-01-Window.dc.html`), is given focus by no key of its own
// (`Desk-02-Keyboard.dc.html`), and shows the area's spinner while a toast waits, and whose words
// are a status (UI-10), the toasts and the two dialogs, whose close buttons are named in the
// area's words (UI-03, ADR-0029) and carry a tooltip (UI-10), and the menu, whose focus starts on
// its first row (`Desk-02-Keyboard.dc.html`), with the line between its rows. The other overlays are HeroUI's parts as they are,
// which the area's index file gives.

import {
  type AlertDialogCloseTriggerProps,
  AlertDialog as HeroAlertDialog,
  Dropdown as HeroDropdown,
  Modal as HeroModal,
  Toast as HeroToast,
  type ModalCloseTriggerProps,
  Separator,
  type ToastCloseButtonProps,
  type ToastContentProps,
  type ToastProviderProps,
  Tooltip,
  toast,
} from '@heroui/react';
import { useEffect } from 'react';
import { Spinner } from './spinner';
import { say } from './words';

/** What the region gives the function that draws each of its toasts. */
type QueuedToast = Parameters<Extract<ToastProviderProps['children'], (...args: never[]) => unknown>>[0];

/**
 * The words of a toast, its title and its line, as a status, where React Aria's toast gives them
 * the role `alert` (COMPONENTS-018).
 */
function ToastContent(props: ToastContentProps) {
  return <HeroToast.Content {...props} role="status" />;
}

/**
 * The button that closes a toast, named `Close` in the area's words, with HeroUI's tooltip of that
 * name (COMPONENTS-025, COMPONENTS-031). Its properties are HeroUI's less `aria-label` and
 * `aria-labelledby`, and it gives HeroUI's button its own `aria-label` after them.
 */
function ToastCloseButton(props: Omit<ToastCloseButtonProps, 'aria-label' | 'aria-labelledby'>) {
  return (
    <Tooltip>
      <HeroToast.CloseButton {...props} aria-label={say.close} />
      <Tooltip.Content>{say.close}</Tooltip.Content>
    </Tooltip>
  );
}

/**
 * A toast of the region's queue, as HeroUI's region draws one where it is given nothing to draw,
 * but with the area's spinner in the place of HeroUI's while the toast waits, its words in
 * `ToastContent`, and its close button in `ToastCloseButton` (COMPONENTS-018, COMPONENTS-025,
 * COMPONENTS-031).
 */
function queuedToast({ toast }: QueuedToast) {
  const { actionProps, description, indicator, isLoading, title, variant } = toast.content;
  return (
    <HeroToast toast={toast} variant={variant}>
      {indicator === null ? null : (
        <HeroToast.Indicator variant={variant}>
          {isLoading ? <Spinner color="current" size="sm" /> : indicator}
        </HeroToast.Indicator>
      )}
      <ToastContent>
        {title ? <HeroToast.Title>{title}</HeroToast.Title> : null}
        {description ? <HeroToast.Description>{description}</HeroToast.Description> : null}
      </ToastContent>
      {actionProps?.children ? <HeroToast.ActionButton {...actionProps} /> : null}
      <ToastCloseButton />
    </HeroToast>
  );
}

/**
 * The region that holds the toasts, mounted once: at the bottom right of the window, over
 * everything else, and with no key of its own that moves focus to it, where HeroUI's has Alt and T,
 * and React Aria's F6 (COMPONENTS-018): while it is drawn, no element of the page hears F6. It draws
 * each toast as `queuedToast` does, where a screen gives it no `children`. Once HeroUI's queue, the
 * one that `toast` adds to, holds no toast that shows, it lets the time of the toasts run again
 * (COMPONENTS-033).
 */
function ToastProvider({ children = queuedToast, ...props }: ToastProviderProps) {
  // React Aria's region holds the time of the queue's toasts while the pointer or focus is in it,
  // and lets it go when they leave it. A region that goes while one is in it, as once a press of
  // the close button took its last toast, lets go of nothing, and the time of the next toast would
  // wait until the pointer passed through the region that shows it: so the region's going lets it go.
  useEffect(() => {
    const queue = toast.getQueue();
    return queue.subscribe(() => {
      if (queue.visibleToasts.length === 0) {
        toast.resumeAll();
      }
    });
  }, []);
  // React Aria takes F6, whatever is held with it but Alt, on the document, before the element that
  // has focus hears it, and moves focus to the region: the window hears the key before. What the
  // webview or the system does with F6 stays, since its default isn't prevented.
  useEffect(() => {
    const keepF6FromThePage = (event: KeyboardEvent): void => {
      if (event.key === 'F6') {
        event.stopPropagation();
      }
    };
    window.addEventListener('keydown', keepF6FromThePage, { capture: true });
    return () => window.removeEventListener('keydown', keepF6FromThePage, { capture: true });
  }, []);
  return (
    <HeroToast.Provider placement="bottom end" hotkey={[]} {...props}>
      {children}
    </HeroToast.Provider>
  );
}

/**
 * A toast, with the parts of HeroUI's, but for the region, which is `ToastProvider`, the part that
 * holds its words, which is `ToastContent`, and its close button, which is `ToastCloseButton`.
 */
export function Toast(props: Parameters<typeof HeroToast>[0]) {
  return <HeroToast {...props} />;
}
Toast.Provider = ToastProvider;
Toast.Content = ToastContent;
Toast.Indicator = HeroToast.Indicator;
Toast.Title = HeroToast.Title;
Toast.Description = HeroToast.Description;
Toast.ActionButton = HeroToast.ActionButton;
Toast.CloseButton = ToastCloseButton;
Toast.Queue = HeroToast.Queue;
Toast.toast = HeroToast.toast;

/**
 * The name of a dialog's close button: the area's `Close`, where a screen names the button by no
 * element of its own, as HeroUI's close button is named `Close` then (COMPONENTS-025).
 */
function closeName(labelledBy: string | undefined): { readonly 'aria-label'?: string } {
  return labelledBy === undefined ? { 'aria-label': say.close } : {};
}

/**
 * How a screen names the button that closes a dialog or a confirmation: by an `aria-label`, by
 * none, and then it is named `Close`, or by another element, with `aria-labelledby`, and then with
 * a `title` too, which its tooltip shows, since the tooltip can't read that element's words.
 */
type CloseNaming =
  | { readonly 'aria-labelledby'?: never; readonly title?: string }
  | { readonly 'aria-labelledby': string; readonly title: string };

/**
 * The button that closes a dialog, named in the area's words where a screen names it not, with
 * HeroUI's tooltip of its `title`, or of its name where it has no `title` (COMPONENTS-031).
 */
function ModalCloseTrigger({ title, ...props }: ModalCloseTriggerProps & CloseNaming) {
  return (
    <Tooltip>
      <HeroModal.CloseTrigger {...closeName(props['aria-labelledby'])} {...props} />
      <Tooltip.Content>{title ?? props['aria-label'] ?? say.close}</Tooltip.Content>
    </Tooltip>
  );
}

/** A dialog in the window, as HeroUI's parts draw it, with `ModalCloseTrigger`. */
export function Modal(props: Parameters<typeof HeroModal>[0]) {
  return <HeroModal {...props} />;
}
Modal.Root = Modal;
Modal.Trigger = HeroModal.Trigger;
Modal.Backdrop = HeroModal.Backdrop;
Modal.Container = HeroModal.Container;
Modal.Dialog = HeroModal.Dialog;
Modal.Header = HeroModal.Header;
Modal.Icon = HeroModal.Icon;
Modal.Heading = HeroModal.Heading;
Modal.Body = HeroModal.Body;
Modal.Footer = HeroModal.Footer;
Modal.CloseTrigger = ModalCloseTrigger;

/**
 * The button that closes a confirmation, named in the area's words where a screen names it not,
 * with HeroUI's tooltip of its `title`, or of its name where it has no `title` (COMPONENTS-031).
 */
function AlertDialogCloseTrigger({ title, ...props }: AlertDialogCloseTriggerProps & CloseNaming) {
  return (
    <Tooltip>
      <HeroAlertDialog.CloseTrigger {...closeName(props['aria-labelledby'])} {...props} />
      <Tooltip.Content>{title ?? props['aria-label'] ?? say.close}</Tooltip.Content>
    </Tooltip>
  );
}

/** A confirmation, as HeroUI's parts draw it, with `AlertDialogCloseTrigger`. */
export function AlertDialog(props: Parameters<typeof HeroAlertDialog>[0]) {
  return <HeroAlertDialog {...props} />;
}
AlertDialog.Root = AlertDialog;
AlertDialog.Trigger = HeroAlertDialog.Trigger;
AlertDialog.Backdrop = HeroAlertDialog.Backdrop;
AlertDialog.Container = HeroAlertDialog.Container;
AlertDialog.Dialog = HeroAlertDialog.Dialog;
AlertDialog.Header = HeroAlertDialog.Header;
AlertDialog.Heading = HeroAlertDialog.Heading;
AlertDialog.Body = HeroAlertDialog.Body;
AlertDialog.Footer = HeroAlertDialog.Footer;
AlertDialog.Icon = HeroAlertDialog.Icon;
AlertDialog.CloseTrigger = AlertDialogCloseTrigger;

/**
 * The rows of a menu, the first of which has focus as the menu opens, also where a pointer opens it,
 * where React Aria's menu has focus itself (COMPONENTS-049).
 */
function DropdownMenu(props: Parameters<typeof HeroDropdown.Menu>[0]) {
  return <HeroDropdown.Menu autoFocus="first" {...props} />;
}

/**
 * A menu that its control opens, whose rows each run an action (COMPONENTS-013, COMPONENTS-015):
 * HeroUI's `Dropdown` and its parts, with HeroUI's properties, but for its rows, which are
 * {@link DropdownMenu}, and the line that may stand between the rows and those that destroy something,
 * which stand last, as the kit's README of the menu has them stand (COMPONENTS-051): HeroUI's
 * `Separator`.
 */
export function Dropdown(props: Parameters<typeof HeroDropdown>[0]) {
  return <HeroDropdown {...props} />;
}
Dropdown.Root = Dropdown;
Dropdown.Trigger = HeroDropdown.Trigger;
Dropdown.Popover = HeroDropdown.Popover;
Dropdown.Menu = DropdownMenu;
Dropdown.Section = HeroDropdown.Section;
Dropdown.Separator = Separator;
Dropdown.Item = HeroDropdown.Item;
Dropdown.ItemIndicator = HeroDropdown.ItemIndicator;
Dropdown.SubmenuIndicator = HeroDropdown.SubmenuIndicator;
Dropdown.SubmenuTrigger = HeroDropdown.SubmenuTrigger;
