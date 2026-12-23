// The sidebar: the kit's, from its compiled script, written in React (ADR-0028). It is 224 pixels
// wide, and folds to a rail of icons at a press of its collapse button, and its parts are the
// workspace's control, the sections of items, and a footer with the person's account and an
// action, which `sidebar-parts.tsx` writes, as it writes the template's line above the footer. Which of its controls carry HeroUI's tooltip, and of
// which words, is COMPONENTS-024's (UI-10).

import {
  Children,
  type HTMLAttributes,
  isValidElement,
  type Key,
  type MouseEventHandler,
  type ReactNode,
  use,
  useCallback,
  useId,
  useMemo,
  useState,
} from 'react';
import { cn } from './cn';
import { GlideMenu } from './glide-menu';
import {
  Account,
  AccountLabel,
  Action,
  ActionLabel,
  definedOnly,
  FooterContext,
  firstLetterOf,
  iconOf,
  Line,
  type SidebarButtonProps,
  SidebarContext,
  type SidebarIcon,
} from './sidebar-parts';
import { WithTooltip } from './with-tooltip';
import { say } from './words';

/** What a sidebar takes beside an `aside` element's properties: whether it is folded to its rail. */
export interface SidebarProps extends HTMLAttributes<HTMLElement> {
  /** Whether the sidebar is folded, where a screen holds it; a press then folds it only through `onCollapsedChange`. */
  readonly collapsed?: boolean;
  /** Whether the sidebar starts folded, where no screen holds it: `false` where it is not given. */
  readonly defaultCollapsed?: boolean;
  /** Called at each press of the collapse button, with whether the sidebar is to be folded. */
  readonly onCollapsedChange?: (collapsed: boolean) => void;
}

/**
 * The sidebar, as an `aside` that its parts go in, named `Sidebar` where a screen gives it no name.
 * A press of its collapse button folds it to its rail, and the next unfolds it, through
 * `onCollapsedChange` where a screen holds `collapsed`, and it folds not by itself (COMPONENTS-023).
 */
export function Sidebar({
  collapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  className,
  children,
  ...props
}: SidebarProps) {
  const [own, setOwn] = useState(defaultCollapsed);
  const folded = collapsed ?? own;
  const toggle = useCallback(() => {
    if (collapsed === undefined) {
      setOwn(!folded);
    }
    onCollapsedChange?.(!folded);
  }, [collapsed, folded, onCollapsedChange]);
  const folding = useMemo(() => ({ collapsed: folded, toggle }), [folded, toggle]);
  return (
    <SidebarContext value={folding}>
      <aside
        aria-label={say.sidebar}
        {...props}
        className={cn('sidebar', className)}
        data-collapsed={folded ? 'true' : 'false'}
      >
        <div className="sidebar__inner">{children}</div>
      </aside>
    </SidebarContext>
  );
}

/**
 * The sidebar's footer, which holds the account and the action. On the rail, where the action
 * stands above the account, it holds each thing that holds the action, `Sidebar.Action` or a
 * screen's own trigger that holds `Sidebar.ActionLabel`, before what else it holds, so that Tab
 * reaches them in the order in which they stand, top to bottom (UI-10, COMPONENTS-030):
 * `sidebar.css` keeps an action that the footer holds directly where it is drawn.
 */
function Footer({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { collapsed } = use(SidebarContext);
  const [actions, setActions] = useState<ReadonlyMap<Key, number>>(() => new Map());
  const hold = useCallback((key: Key) => {
    const count = (by: number) =>
      setActions((held) => {
        const next = new Map(held);
        const times = (next.get(key) ?? 0) + by;
        if (times > 0) {
          next.set(key, times);
        } else {
          next.delete(key);
        }
        return next;
      });
    count(1);
    return () => count(-1);
  }, []);
  const placed = Children.toArray(children).map((child) =>
    isValidElement(child) && child.key !== null ? (
      <FooterContext key={child.key} value={{ key: child.key, hold }}>
        {child}
      </FooterContext>
    ) : (
      child
    ),
  );
  const holdsAction = (child: ReactNode) =>
    isValidElement(child) && child.key !== null && actions.has(child.key);
  return (
    <div {...props} className={cn('sidebar__footer', className)}>
      {collapsed ? [...placed.filter(holdsAction), ...placed.filter((child) => !holdsAction(child))] : placed}
    </div>
  );
}

/** A part of the sidebar that is a `div` of the class `name`, with what a screen puts in it. */
function part(name: string) {
  return ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
    <div {...props} className={cn(name, className)} />
  );
}

/** What the workspace's control shows: the workspace's tile, its name, and a chevron. */
export interface SidebarWorkspaceLabelProps {
  readonly name?: string;
  /** What the tile shows: the name's first letter where it is not given. */
  readonly monogram?: string;
  /** A picture for the tile, in place of the monogram. */
  readonly src?: string;
  /** A dashed tile and a muted name, for when there is no workspace. */
  readonly placeholder?: boolean;
  /** Whether the chevron that says that a menu opens shows: it does where this is not given. */
  readonly chevron?: boolean;
}

/**
 * The workspace's tile, its name and its chevron, which a screen's own trigger of a menu may hold.
 * That trigger is the screen's control, which carries the name and the tooltip that the screen
 * gives it (UI-10): on the rail the name that it shows is hidden.
 */
function WorkspaceLabel({
  name = '',
  monogram,
  src,
  placeholder = false,
  chevron = true,
  nameId,
}: SidebarWorkspaceLabelProps & { readonly nameId?: string }) {
  const mark = monogram ?? firstLetterOf(name);
  return (
    <>
      <span className="sidebar__tile" aria-hidden={true} data-placeholder={placeholder ? 'true' : undefined}>
        {placeholder ? null : src ? <img src={src} alt="" /> : mark}
      </span>
      <span className="sidebar__workspace-name sidebar__copy" id={nameId}>
        {name}
      </span>
      {chevron ? (
        <span className="sidebar__chevron sidebar__copy" aria-hidden={true}>
          {iconOf('NavArrowDown', 14)}
        </span>
      ) : null}
    </>
  );
}

/**
 * The workspace's control, a button. On the rail it shows the tile alone, is named by the
 * workspace's name where a screen gives it neither a name nor what it shows, and carries a
 * tooltip of the name (COMPONENTS-024). A `title` that a screen gives is its tooltip's words
 * wherever it is.
 */
function Workspace({
  name,
  monogram,
  src,
  chevron,
  placeholder,
  className,
  children,
  onPress,
  onClick,
  title,
  ...props
}: SidebarWorkspaceLabelProps & SidebarButtonProps) {
  const { collapsed } = use(SidebarContext);
  const nameId = useId();
  const label = { name, monogram, src, chevron, placeholder, nameId };
  // On the rail the name is hidden, and names the button only where the button points to it.
  const named = props['aria-label'] !== undefined || props['aria-labelledby'] !== undefined;
  return (
    <WithTooltip placement="right" words={title ?? (collapsed ? name : undefined)}>
      <button
        type="button"
        aria-labelledby={collapsed && !named && children === undefined ? nameId : undefined}
        {...props}
        className={cn('sidebar__workspace', className)}
        data-placeholder={placeholder ? 'true' : undefined}
        onClick={onClick ?? onPress}
      >
        {children ?? <WorkspaceLabel {...definedOnly(label)} />}
      </button>
    </WithTooltip>
  );
}

/**
 * What the button that folds the sidebar takes: a screen that names it by another element, with
 * `aria-labelledby`, gives it a `title` too, which its tooltip shows, since the tooltip can't read
 * that element's words.
 */
type SidebarCollapseButtonProps = SidebarButtonProps &
  (
    | { readonly 'aria-labelledby'?: undefined }
    | { readonly 'aria-labelledby': string; readonly title: string }
  );

/**
 * The button that folds the sidebar to its rail, or unfolds it, at a press (COMPONENTS-023). It is
 * named by the `aria-label` or the `aria-labelledby` that a screen gives it, and otherwise
 * `Collapse sidebar`, or `Expand sidebar` on the rail, and carries a tooltip of the `title` that a
 * screen gives it, or else of its name (COMPONENTS-024).
 */
function CollapseButton({
  className,
  children,
  onPress,
  onClick,
  title,
  ...props
}: SidebarCollapseButtonProps) {
  const { collapsed, toggle } = use(SidebarContext);
  const labelled = props['aria-labelledby'] !== undefined;
  const name =
    props['aria-label'] ?? (labelled ? undefined : collapsed ? say.expandSidebar : say.collapseSidebar);
  return (
    <WithTooltip placement="right" words={title ?? name}>
      <button
        type="button"
        {...props}
        aria-label={name}
        aria-expanded={!collapsed}
        className={cn('sidebar__collapse', className)}
        onClick={(event) => {
          onClick?.(event);
          onPress?.(event);
          toggle();
        }}
      >
        {children ?? iconOf(collapsed ? 'SidebarExpand' : 'SidebarCollapse')}
      </button>
    </WithTooltip>
  );
}

/** What a section of the sidebar takes: a `label` that shows above its rows, or an `aria-label`. */
export interface SidebarSectionProps extends Omit<HTMLAttributes<HTMLElement>, 'label'> {
  readonly label?: ReactNode;
}

/**
 * A section of items, under its label, with the highlight that glides between its rows. With a
 * label or an `aria-label` it is a `nav`, named by its `aria-label`, or else by a label that is
 * text.
 */
function Section({ label, className, children, ...props }: SidebarSectionProps) {
  const labelled = Boolean(label);
  const Element = labelled || props['aria-label'] ? 'nav' : 'div';
  return (
    <Element
      {...props}
      className={cn('sidebar__section', className)}
      aria-label={props['aria-label'] || (typeof label === 'string' ? label : undefined)}
    >
      {labelled ? (
        <div className="sidebar__label sidebar__copy" aria-hidden={true}>
          {label}
        </div>
      ) : null}
      <GlideMenu
        className="sidebar__rows"
        highlightClassName="sidebar__highlight"
        rowSelector=".sidebar__item"
      >
        {children}
      </GlideMenu>
    </Element>
  );
}

/** What an item of the sidebar takes: its icon and words, where it leads, and its count. */
export interface SidebarItemProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  readonly icon?: SidebarIcon;
  /** Where the item leads: with it, the item is a link, and without it, a button. */
  readonly href?: string;
  /** Whether the item is the page that the person is on. */
  readonly current?: boolean;
  /** A quiet number, or short words, at the end of the row. */
  readonly count?: ReactNode;
  readonly onPress?: MouseEventHandler<HTMLElement>;
  readonly children?: ReactNode;
}

/**
 * An item of a section, a link where it has `href` and a button where it has none. On the rail it
 * shows its icon alone, and, where its words are text, is named by them where a screen gives it no
 * name, and carries a tooltip of them (COMPONENTS-024). A `title` that a screen gives is its
 * tooltip's words wherever it is.
 */
function Item({
  icon,
  href,
  current = false,
  count,
  children,
  className,
  onPress,
  onClick,
  title,
  ...props
}: SidebarItemProps) {
  const { collapsed } = use(SidebarContext);
  const text = typeof children === 'string' ? children : undefined;
  const shared = {
    ...props,
    className: cn('sidebar__item', className),
    'aria-current': current ? ('page' as const) : undefined,
    'aria-label': props['aria-label'] ?? (collapsed ? text : undefined),
    onClick: onClick ?? onPress,
  };
  const glyph = iconOf(icon);
  const inner = (
    <>
      {glyph === null ? null : (
        <span className="sidebar__icon" aria-hidden={true}>
          {glyph}
        </span>
      )}
      <span className="sidebar__text sidebar__copy">{children}</span>
      {count === undefined || count === null || count === '' ? null : (
        <span className="sidebar__count sidebar__copy">{count}</span>
      )}
    </>
  );
  return (
    <WithTooltip placement="right" words={title ?? (collapsed ? text : undefined)}>
      {href === undefined ? (
        <button type="button" {...shared}>
          {inner}
        </button>
      ) : (
        <a href={href} {...shared}>
          {inner}
        </a>
      )}
    </WithTooltip>
  );
}

/** The sidebar's top, a row that holds what a screen gives it, such as a workspace's control and the collapse button. */
Sidebar.Header = part('sidebar__header');
Sidebar.Workspace = Workspace;
Sidebar.WorkspaceLabel = WorkspaceLabel;
Sidebar.CollapseButton = CollapseButton;
/** The part of the sidebar that takes the room that is left, and scrolls by itself where what it holds is taller. */
Sidebar.Content = part('sidebar__content');
Sidebar.Section = Section;
Sidebar.Item = Item;
/** Room that pushes what follows it to the sidebar's foot, at least 12 pixels high. */
Sidebar.Spacer = part('sidebar__spacer');
Sidebar.Line = Line;
Sidebar.Footer = Footer;
Sidebar.Account = Account;
Sidebar.AccountLabel = AccountLabel;
Sidebar.Action = Action;
Sidebar.ActionLabel = ActionLabel;
