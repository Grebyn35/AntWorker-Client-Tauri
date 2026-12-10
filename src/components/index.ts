// The `components` area: the components that the screens are built from, with the kit's tokens
// in their stylesheet, and the two functions that the components and the screens share: the one
// that writes a date or a time, and the one through which code reads its area's words.
//
// This is the area's index file (ARCH-10).

import {
  Alert as HeroUiAlert,
  Avatar as HeroUiAvatar,
  Checkbox as HeroUiCheckbox,
  DateField as HeroUiDateField,
  Description as HeroUiDescription,
  Dropdown as HeroUiDropdown,
  Header as HeroUiHeader,
  Input as HeroUiInput,
  InputGroup as HeroUiInputGroup,
  InputOTP as HeroUiInputOtp,
  Label as HeroUiLabel,
  Link as HeroUiLink,
  ListBox as HeroUiListBox,
  Popover as HeroUiPopover,
  Radio as HeroUiRadio,
  SearchField as HeroUiSearchField,
  Skeleton as HeroUiSkeleton,
  Table as HeroUiTable,
  TextField as HeroUiTextField,
  toast as HeroUiToast,
  Tooltip as HeroUiTooltip,
} from '@heroui/react';
import './styles.css';

// The components that the kit adds on HeroUI's parts, which are those parts as they are, but for
// those that the area writes over, which come from the files below.
/**
 * A notice that stands in a page, with its icon, its title and its words: HeroUI's `Alert` and its
 * parts, with HeroUI's properties.
 */
export const Alert = HeroUiAlert;
/**
 * A person's picture, or the initials of the name where there is none: HeroUI's `Avatar` and its
 * parts, with HeroUI's properties.
 */
export const Avatar = HeroUiAvatar;
/**
 * A box that a person checks and unchecks, with its words, which flips at a click and at Space
 * (COMPONENTS-009): HeroUI's `Checkbox` and its parts, with HeroUI's properties.
 */
export const Checkbox = HeroUiCheckbox;
/**
 * A field of a date, in its parts, the day, the month and the year, in the order that the device's
 * region gives them (COMPONENTS-012): HeroUI's `DateField` and its parts, with HeroUI's
 * properties.
 */
export const DateField = HeroUiDateField;
/**
 * The words under a field that say what it takes: HeroUI's `Description`, with HeroUI's
 * properties.
 */
export const Description = HeroUiDescription;
/**
 * A menu that its control opens, whose rows each run an action (COMPONENTS-013, COMPONENTS-015):
 * HeroUI's `Dropdown` and its parts, with HeroUI's properties.
 */
export const Dropdown = HeroUiDropdown;
/**
 * The title of a section of a menu or of a list of choices: HeroUI's `Header`, with HeroUI's
 * properties.
 */
export const Header = HeroUiHeader;
/** The box of a text field, which a person types in: HeroUI's `Input`, with HeroUI's properties. */
export const Input = HeroUiInput;
/**
 * The box of a field that holds its text box between parts that stand before or after it, such as
 * an icon: HeroUI's `InputGroup` and its parts, with HeroUI's properties.
 */
export const InputGroup = HeroUiInputGroup;
/**
 * The boxes of a code, one for each of its characters, which take a typed character and a paste of
 * the whole code (COMPONENTS-011): HeroUI's `InputOTP` and its parts, with HeroUI's properties.
 */
// biome-ignore lint/style/useNamingConvention: the kit's name, which its previews and the boards read
export const InputOTP = HeroUiInputOtp;
/** The words that name a field: HeroUI's `Label`, with HeroUI's properties. */
export const Label = HeroUiLabel;
/** A link in a line of words: HeroUI's `Link` and its parts, with HeroUI's properties. */
export const Link = HeroUiLink;
/**
 * A list of choices, of which a person chooses one or more (COMPONENTS-016): HeroUI's `ListBox`
 * and its parts, with HeroUI's properties.
 */
export const ListBox = HeroUiListBox;
/**
 * What opens over the page beside the control that opens it (COMPONENTS-013): HeroUI's `Popover`
 * and its parts, with HeroUI's properties.
 */
export const Popover = HeroUiPopover;
/**
 * One choice of a group of radios, which `RadioGroup` holds (COMPONENTS-010): HeroUI's `Radio` and
 * its parts, with HeroUI's properties.
 */
export const Radio = HeroUiRadio;
/**
 * A field that a person types a search in, with the button that clears it: HeroUI's `SearchField`
 * and its parts, with HeroUI's properties.
 */
export const SearchField = HeroUiSearchField;
/**
 * The shape of what is loading, in its place, which shimmers where it is given no `animationType`:
 * HeroUI's `Skeleton`, with HeroUI's properties.
 */
export const Skeleton = HeroUiSkeleton;
/**
 * A table of rows under the headers of its columns: HeroUI's `Table` and its parts, with HeroUI's
 * properties.
 */
export const Table = HeroUiTable;
/**
 * A text field, which holds its label, its box, its description and its error together
 * (COMPONENTS-007, COMPONENTS-008): HeroUI's `TextField`, with HeroUI's properties.
 */
export const TextField = HeroUiTextField;
/**
 * The words that show beside a control under the pointer or with keyboard focus (COMPONENTS-017):
 * HeroUI's `Tooltip` and its parts, with HeroUI's properties.
 */
export const Tooltip = HeroUiTooltip;
/**
 * Shows a toast in the region that `Toast` draws, which takes no focus (COMPONENTS-018): HeroUI's
 * `toast`, with HeroUI's options.
 */
export const toast = HeroUiToast;
export { Button, type ButtonProps, buttonVariants } from './button';
export { Chip, type ChipProps } from './chip';
export { followRegion, formatDate } from './dates';
export { EmptyState, type EmptyStateProps } from './empty-state';
export { FieldError, RadioGroup } from './fields';
export { type Icon, type IconName, Icons } from './icons';
export { Kbd, type KbdProps } from './kbd';
export { language, words } from './language';
export { WindowLocale } from './locale';
export { AlertDialog, Modal, Toast } from './overlays';
export { QrCode } from './qr-code';
export { SegmentedControl, type SegmentedControlProps } from './segmented-control';
export { Sidebar } from './sidebar';
export { Spinner, type SpinnerProps } from './spinner';
export { StatusPill } from './status-pill';
export { Switch, type SwitchProps } from './switch';
export { Tabs } from './tabs';
