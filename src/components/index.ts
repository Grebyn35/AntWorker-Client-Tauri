// The `components` area: the components that the screens are built from, with the kit's tokens
// in their stylesheet, and the two functions that the components and the screens share: the one
// that writes a date or a time, and the one through which code reads its area's words.
//
// This is the area's index file (ARCH-10).

import './styles.css';

// The fields that the kit adds on HeroUI's parts, which are those parts as they are, but for the
// three of `fields.tsx`.
export {
  Checkbox,
  Description,
  Input,
  InputGroup,
  InputOTP,
  Label,
  Radio,
  SearchField,
  TextField,
} from '@heroui/react';
export { Button, type ButtonProps, buttonVariants } from './button';
export { followRegion, formatDate } from './dates';
export { DateField, FieldError, RadioGroup } from './fields';
export { language, words } from './language';
