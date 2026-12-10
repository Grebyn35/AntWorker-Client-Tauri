// The `components` area: the components that the screens are built from, with the kit's tokens
// in their stylesheet, and the two functions that the components and the screens share: the one
// that writes a date or a time, and the one through which code reads its area's words.
//
// This is the area's index file (ARCH-10).

import './styles.css';

// The components that the kit adds on HeroUI's parts, which are those parts as they are, but for
// those that the area writes over, which come from the files below.
export {
  Alert,
  Avatar,
  Checkbox,
  DateField,
  Description,
  Dropdown,
  Header,
  Input,
  InputGroup,
  InputOTP,
  Label,
  Link,
  ListBox,
  Popover,
  Radio,
  SearchField,
  Skeleton,
  Table,
  TextField,
  Tooltip,
  toast,
} from '@heroui/react';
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
