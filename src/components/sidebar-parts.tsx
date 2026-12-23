// What stands in the sidebar's footer, the person's account and an action, such as the bell, the line
// above it, and what the sidebar's parts share: their icons, their folding, their buttons' properties,
// and by which what the footer holds tells it that it holds the action (ADR-0028).

import { Avatar, Badge } from '@heroui/react';
import {
  type ButtonHTMLAttributes,
  createContext,
  type HTMLAttributes,
  type Key,
  type MouseEventHandler,
  type ReactNode,
  use,
  useId,
  useLayoutEffect,
} from 'react';
import { cn } from './cn';
import { type IconName, Icons } from './icons';
import { Spinner } from './spinner';
import { WithTooltip } from './with-tooltip';

/** An icon of the sidebar: the name of one of `Icons`. */
export type SidebarIcon = IconName;

/** `icon` drawn: the icon that it names, at `size` pixels where it is given, or nothing where there is none. */
export function iconOf(icon: SidebarIcon | undefined, size?: number): ReactNode {
  if (icon === undefined) {
    return null;
  }
  const Glyph = Icons[icon];
  return <Glyph {...(size === undefined ? {} : { width: size, height: size })} />;
}

/** Whether the sidebar is folded to its rail, and what folds or unfolds it. */
export interface Folding {
  readonly collapsed: boolean;
  readonly toggle: () => void;
}

/** The sidebar's folding, which each of its parts reads. */
export const SidebarContext = createContext<Folding>({ collapsed: false, toggle: () => undefined });

/**
 * What the footer gives each thing that it holds: the thing's key, and the call that says that the
 * thing of that key holds the action, which returns the call that says that it holds it no more.
 */
export interface FooterPlace {
  readonly key: Key;
  readonly hold: (key: Key) => () => void;
}

/** The place in the footer of what holds the caller, where the caller stands in a footer. */
export const FooterContext = createContext<FooterPlace | undefined>(undefined);

/** Tells the footer, where the caller stands in one, that what it holds there holds the action. */
function useHeldAsAction(): void {
  const place = use(FooterContext);
  const key = place?.key;
  const hold = place?.hold;
  useLayoutEffect(() => (key === undefined || hold === undefined ? undefined : hold(key)), [key, hold]);
}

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

/** What splits a text into characters as a person reads them, each of one code unit or of several. */
const CHARACTERS = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * The first character of `text` after any whitespace, in capitals, as a person reads one: a letter
 * with the marks on it, or an emoji, whole (COMPONENTS-038). Empty where `text` holds whitespace alone.
 */
export function firstLetterOf(text: string): string {
  const [first] = CHARACTERS.segment(text.trim());
  return first?.segment.toUpperCase() ?? '';
}

/** The initials of `name`, a person's: the first letters of its first two words ({@link firstLetterOf}). */
export function initialsOf(name: string): string {
  return name.split(/\s/).filter(Boolean).slice(0, 2).map(firstLetterOf).join('');
}

/** What the account's control shows: the person's avatar, their name, and three dots. */
export interface SidebarAccountLabelProps {
  readonly name?: string;
  /** The id of the element of the name, by which the control is named on the rail. */
  readonly nameId?: string;
  /** What the avatar shows: those of the name ({@link initialsOf}) where it is not given. */
  readonly initials?: string;
  /** The person's picture. */
  readonly src?: string;
  /** Whether the three dots that say that a menu opens show: they do where this is not given. */
  readonly chevron?: boolean;
}

/**
 * The person's avatar, their name and the three dots, which a screen's own trigger of a menu may
 * hold. That trigger is the screen's control, which carries the name and the tooltip that the
 * screen gives it (UI-10): on the rail the name that it shows is hidden.
 */
export function AccountLabel({ name = '', nameId, initials, src, chevron = true }: SidebarAccountLabelProps) {
  const letters = initials ?? initialsOf(name);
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
 * of the person's name, which names the button there where a screen gives it neither a name nor
 * what it shows (COMPONENTS-024).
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
    <WithTooltip placement="right" words={title ?? (collapsed && name ? name : undefined)}>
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

/**
 * The action's icon, with its count as HeroUI's badge, which a screen's own trigger may hold. That
 * trigger is the screen's control, which carries the name and the tooltip that the screen gives
 * it (UI-10), and the footer holds what holds it before the account on the rail, as it does the
 * action (COMPONENTS-030).
 */
export function ActionLabel({ icon, count, color }: SidebarActionLabelProps) {
  useHeldAsAction();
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
 * The action beside the account, such as the bell, a button named as `SidebarActionNaming` says,
 * which carries a tooltip of its `title`, or of its `aria-label` where it has no `title`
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
  useHeldAsAction();
  return (
    <WithTooltip placement="right" words={title ?? name}>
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

/** What the sidebar's line takes: its icon, its words, and the control after them. */
export interface SidebarLineProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The icon before its words: without one, the line shows the spinner, of something under way. */
  readonly icon?: SidebarIcon;
  readonly words: ReactNode;
  /** The control after its words, such as a small button. */
  readonly control?: ReactNode;
}

/**
 * The line at the sidebar's foot, above its footer: the spinner, where it is given no icon, or else
 * its icon, each hidden from a screen reader, then its words, and the control that it is given. On
 * the rail it holds its spinner or its icon alone (COMPONENTS-034).
 */
export function Line({ icon, words, control, className, ...props }: SidebarLineProps) {
  const { collapsed } = use(SidebarContext);
  return (
    <div
      {...props}
      className={cn('sidebar__line', className)}
      data-icon={icon === undefined ? undefined : 'true'}
    >
      {icon === undefined ? (
        <Spinner aria-hidden size="sm" />
      ) : (
        <span className="sidebar__icon sidebar__line-icon" aria-hidden={true}>
          {iconOf(icon)}
        </span>
      )}
      {collapsed ? null : (
        <>
          <span className="sidebar__line-words">{words}</span>
          {control}
        </>
      )}
    </div>
  );
}
