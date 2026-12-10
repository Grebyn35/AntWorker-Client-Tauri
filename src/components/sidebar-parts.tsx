// The sidebar's footer, with the person's account and an action, such as the bell, and what the
// sidebar's parts share: their icons, their tooltips and their buttons' properties (ADR-0028).

import { Avatar, Badge, Tooltip } from '@heroui/react';
import {
  type ButtonHTMLAttributes,
  type ComponentProps,
  createContext,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
  use,
  useId,
} from 'react';
import { Focusable } from 'react-aria-components';
import { cn } from './cn';
import { type IconName, Icons } from './icons';

/** An icon of the sidebar: the name of one of `Icons`, or an element. */
export type SidebarIcon = IconName | ReactElement;

/** Whether `value` names one of `Icons`. */
function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && Object.hasOwn(Icons, value);
}

/** `icon` drawn: the icon that it names, at `size` pixels where it is given, or the element itself. */
export function iconOf(icon: SidebarIcon | undefined, size?: number): ReactNode {
  if (typeof icon === 'string') {
    if (!isIconName(icon)) {
      return null;
    }
    const Glyph = Icons[icon];
    return <Glyph {...(size === undefined ? {} : { width: size, height: size })} />;
  }
  return icon ?? null;
}

/**
 * `control` with HeroUI's tooltip of `words`, which shows at once when keyboard focus reaches it,
 * and after a moment under the pointer, or with none, where `words` is `undefined`.
 */
export function WithTooltip({
  words,
  children,
}: {
  readonly words: string | undefined;
  readonly children: ComponentProps<typeof Focusable>['children'];
}) {
  return (
    <Tooltip isDisabled={words === undefined}>
      <Focusable>{children}</Focusable>
      <Tooltip.Content placement="right">{words}</Tooltip.Content>
    </Tooltip>
  );
}

/** Whether the sidebar is folded to its rail, and what folds or unfolds it. */
export interface Folding {
  readonly collapsed: boolean;
  readonly toggle: () => void;
}

/** The sidebar's folding, which each of its parts reads. */
export const SidebarContext = createContext<Folding>({ collapsed: false, toggle: () => undefined });

/** What a button of the sidebar takes: a button's properties, and `onPress`, which `onClick` is too. */
export interface SidebarButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly onPress?: MouseEventHandler<HTMLButtonElement>;
}

/** `values` without the keys whose value is `undefined`, as optional properties take them. */
export function definedOnly<T extends object>(values: T): Defined<T> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Defined<T>;
}

/** The properties of `T`, each optional, and none `undefined` where it is given. */
type Defined<T> = { [Key in keyof T]?: Exclude<T[Key], undefined> };

/** What the account's control shows: the person's avatar, their name, and three dots. */
export interface SidebarAccountLabelProps {
  readonly name?: string;
  /** The id of the element of the name, by which the control is named on the rail. */
  readonly nameId?: string;
  /** What the avatar shows: the first letters of the name's first two words where it is not given. */
  readonly initials?: string;
  /** The person's picture. */
  readonly src?: string;
  /** Whether the three dots that say that a menu opens show: they do where this is not given. */
  readonly chevron?: boolean;
}

/** The person's avatar, their name and the three dots, which a screen's own trigger of a menu may hold. */
export function AccountLabel({ name = '', nameId, initials, src, chevron = true }: SidebarAccountLabelProps) {
  const letters =
    initials ??
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join('')
      .toUpperCase();
  return (
    <>
      <Avatar size="sm" variant="soft">
        {src ? <Avatar.Image src={src} alt="" /> : null}
        <Avatar.Fallback>{letters}</Avatar.Fallback>
      </Avatar>
      <span className="sidebar__account-name sidebar__copy" id={nameId}>
        {name}
      </span>
      {chevron ? (
        <span className="sidebar__chevron sidebar__copy" aria-hidden={true}>
          {iconOf('MoreHoriz', 14)}
        </span>
      ) : null}
    </>
  );
}

/**
 * The account's control, a button in the footer, which shows the avatar alone on the rail. It
 * carries a tooltip of the `title` that a screen gives it, and on the rail, where it gives none,
 * of the person's name, which names the button there where a screen names it not
 * (COMPONENTS-024).
 */
export function Account({
  name,
  initials,
  src,
  chevron,
  className,
  children,
  onPress,
  onClick,
  title,
  ...props
}: Omit<SidebarAccountLabelProps, 'nameId'> & SidebarButtonProps) {
  const { collapsed } = use(SidebarContext);
  const nameId = useId();
  const named = props['aria-label'] !== undefined || props['aria-labelledby'] !== undefined;
  return (
    <WithTooltip words={title ?? (collapsed && name ? name : undefined)}>
      <button
        type="button"
        aria-labelledby={collapsed && !named && children === undefined && name ? nameId : undefined}
        {...props}
        className={cn('sidebar__account', className)}
        onClick={onClick ?? onPress}
      >
        {children ?? <AccountLabel {...definedOnly({ name, nameId, initials, src, chevron })} />}
      </button>
    </WithTooltip>
  );
}

/** What the action's control shows: its icon, and a count on it. */
export interface SidebarActionLabelProps {
  readonly icon?: SidebarIcon;
  /** A count on the icon, which shows where it is neither empty nor 0. */
  readonly count?: ReactNode;
  /** The count's color: HeroUI's badge's default where it is not given. */
  readonly color?: 'danger' | 'accent' | 'success';
}

/** Whether `count` shows on the action: it does where it is neither absent, empty nor 0. */
function hasCount(count: ReactNode): boolean {
  return count !== undefined && count !== null && count !== '' && count !== 0 && count !== '0';
}

/** The action's icon, with its count as HeroUI's badge, which a screen's own trigger may hold. */
export function ActionLabel({ icon, count, color }: SidebarActionLabelProps) {
  return (
    <Badge.Anchor className="sidebar__action-anchor">
      <span className="sidebar__icon" aria-hidden={true}>
        {iconOf(icon)}
      </span>
      {hasCount(count) ? (
        <Badge {...(color === undefined ? {} : { color })} className="sidebar__badge">
          {count}
        </Badge>
      ) : null}
    </Badge.Anchor>
  );
}

/**
 * How a screen names the action, which shows an icon alone: by an `aria-label`, by a `title`,
 * which names it where it has no `aria-label`, or by another element, with `aria-labelledby`,
 * and then with a `title` too, which its tooltip shows, since the tooltip can't read that
 * element's words.
 */
type SidebarActionNaming =
  | { readonly 'aria-label': string; readonly 'aria-labelledby'?: undefined; readonly title?: string }
  | { readonly title: string; readonly 'aria-label'?: undefined; readonly 'aria-labelledby'?: undefined }
  | { readonly 'aria-labelledby': string; readonly title: string; readonly 'aria-label'?: undefined };

/**
 * The action beside the account, such as the bell, a button whose `aria-label` names it, which
 * carries a tooltip of its `title`, or of its `aria-label` where it has no `title`
 * (COMPONENTS-024). On the rail it sits above the avatar.
 */
export function Action({
  icon,
  count,
  color,
  className,
  children,
  onPress,
  onClick,
  title,
  ...props
}: SidebarActionLabelProps &
  Omit<SidebarButtonProps, 'color' | 'aria-label' | 'aria-labelledby' | 'title'> &
  SidebarActionNaming) {
  const name = props['aria-label'] ?? (props['aria-labelledby'] === undefined ? title : undefined);
  return (
    <WithTooltip words={title ?? name}>
      <button
        type="button"
        {...props}
        aria-label={name}
        className={cn('sidebar__action', className)}
        onClick={onClick ?? onPress}
      >
        {children ?? <ActionLabel {...definedOnly({ icon, count, color })} />}
      </button>
    </WithTooltip>
  );
}
