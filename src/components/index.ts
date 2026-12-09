// The `components` area: the components that the screens are built from, with the kit's tokens
// in their stylesheet, and the two functions that the components and the screens share: the one
// that writes a date or a time, and the one through which code reads its area's words.
//
// This is the area's index file (ARCH-10).

import './styles.css';

// The components that the kit adds on HeroUI's parts, which are those parts as they are, but for
// those that `fields.tsx` and `overlays.tsx` write over.
export {
  Alert,
  AlertDialog,
  Avatar,
  Checkbox,
  Description,
  Dropdown,
  EmptyState,
  Header,
  Input,
  InputGroup,
  InputOTP,
  Kbd,
  Label,
  Link,
  ListBox,
  Modal,
  Popover,
  Radio,
  SearchField,
  Skeleton,
  Spinner,
  Table,
  Tabs,
  TextField,
  Tooltip,
  toast,
} from '@heroui/react';
export { Button, type ButtonProps, buttonVariants } from './button';
export { Chip, type ChipProps } from './chip';
export { followRegion, formatDate } from './dates';
export { DateField, FieldError, RadioGroup } from './fields';
export { type Icon, type IconName, Icons } from './icons';
export { language, words } from './language';
export { Toast } from './overlays';
export { QrCode } from './qr-code';
export { SegmentedControl, type SegmentedControlProps } from './segmented-control';
export { Sidebar } from './sidebar';
export { StatusPill } from './status-pill';
export { Switch, type SwitchProps } from './switch';
