// The icons that HeroUI's parts draw, such as the search field's magnifier and the cross of the
// button that clears it, as the kit draws them: iconoir's, at 16 pixels with a stroke of 1.8
// (ADR-0028). The window's build and the window tests put this module in the place of HeroUI's own
// icons, under the names that HeroUI's module gives them, as `kitIcons` in `vite.config.ts` says.

import {
  ArrowUpRight,
  Calendar,
  CheckCircle,
  Circle,
  InfoCircle,
  Minus,
  NavArrowDown,
  NavArrowLeft,
  NavArrowRight,
  NavArrowUp,
  Plus,
  Search,
  WarningCircle,
  WarningTriangle,
  Xmark,
} from 'iconoir-react';
import type { ComponentType, SVGProps } from 'react';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

/** `icon` as the kit draws it in HeroUI's parts, where a part gives no size or stroke of its own. */
function asTheKitDraws(icon: Icon): Icon {
  const Drawn = icon;
  return (props) => (
    <Drawn width={16} height={16} strokeWidth={1.8} aria-hidden={true} role="presentation" {...props} />
  );
}

export const CircleDashedIcon = asTheKitDraws(Circle);
export const CloseIcon = asTheKitDraws(Xmark);
export const DangerIcon = asTheKitDraws(WarningCircle);
export const ExternalLinkIcon = asTheKitDraws(ArrowUpRight);
export const IconCalendar = asTheKitDraws(Calendar);
export const IconChevronDown = asTheKitDraws(NavArrowDown);
export const IconChevronLeft = asTheKitDraws(NavArrowLeft);
export const IconChevronRight = asTheKitDraws(NavArrowRight);
export const IconChevronUp = asTheKitDraws(NavArrowUp);
export const IconMinus = asTheKitDraws(Minus);
export const IconPlus = asTheKitDraws(Plus);
export const IconSearch = asTheKitDraws(Search);
export const InfoIcon = asTheKitDraws(InfoCircle);
export const SuccessIcon = asTheKitDraws(CheckCircle);
export const WarningIcon = asTheKitDraws(WarningTriangle);
