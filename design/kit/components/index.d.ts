// Beautiful UI component props. Documentation only.
// Originals mirror the kit's TypeScript (slev12397/beautiful-ui). Additions take HeroUI v3's documented API (React Aria Components underneath);
// their variant props select Beautiful UI styling from this system's stylesheet.
import type * as React from 'react';

/** Button */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** @default 'secondary' — primary: ink fill (one per view); accent and success: the only coloured fills; danger: red fill, for the one action that destroys something; ghost: hover-2 fill; quiet: transparent until hovered */
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent' | 'success' | 'danger' | 'quiet';
  /** @default 'md' — xs 28px toolbar pill, sm 27px action pill, md 36px */
  size?: 'xs' | 'sm' | 'md';
  /** Also accepted: disabled */
  isDisabled?: boolean;
  /** React Aria press handler (onClick works too) */
  onPress?: (e: unknown) => void;
}
/** Beautiful UI's pill button (React Aria Button underneath). */
export declare const Button: React.FC<ButtonProps>;
/** The Button's class recipe, for making other elements (overlay triggers, links) look like a Button. */
export declare function buttonVariants(opts?: { variant?: ButtonProps['variant']; size?: ButtonProps['size'] }): string;

/** Switch */
export interface SwitchProps { checked: boolean; onChange: (value: boolean) => void; label?: string; }
/** Beautiful UI's on/off switch: ink track when on. */
export declare const Switch: React.FC<SwitchProps>;

/** Chip */
export interface ChipProps { children: React.ReactNode; tone?: 'neutral' | 'accent' | 'orange'; className?: string; }
/** Monospace token chip for code values inside text. */
export declare const Chip: React.FC<ChipProps>;

/** StatusPill */
export interface StatusPillProps { children: React.ReactNode; tone?: 'green' | 'orange' | 'red' | 'accent' | 'neutral'; dot?: boolean; className?: string; }
/** Rounded status label with a coloured dot. */
export declare const StatusPill: React.FC<StatusPillProps>;

/** EntityChip */
export interface EntityChipProps { name: string; color?: string; monogram?: React.ReactNode; className?: string; }
/** Inline person/object reference: monogram + name. */
export declare const EntityChip: React.FC<EntityChipProps>;
export interface MonogramProps { children: React.ReactNode; color?: string; className?: string; }
/** 16px coloured initials circle (used by EntityChip). */
export declare const Monogram: React.FC<MonogramProps>;

/** ValuePill */
export interface ValuePillProps { children: React.ReactNode; tone?: 'neutral' | 'green' | 'orange' | 'red' | 'accent'; className?: string; }
/** Tinted pill for a value inside text. */
export declare const ValuePill: React.FC<ValuePillProps>;

/** TextRow */
export interface TextRowProps { label: React.ReactNode; value: React.ReactNode; meta?: React.ReactNode; className?: string; }
/** Label-value row. */
export declare const TextRow: React.FC<TextRowProps>;

/** ProgressRing */
export interface ProgressRingProps { progress: number; tone?: 'orange' | 'green' | 'red' | 'accent'; size?: number; children?: React.ReactNode; className?: string; }
/** Small progress ring with content (a step number) in the middle. progress is 0..1. */
export declare const ProgressRing: React.FC<ProgressRingProps>;

/** Shimmer */
export interface ShimmerProps { children: React.ReactNode; className?: string; }
/** Light sweep across a working-state label. */
export declare const Shimmer: React.FC<ShimmerProps>;

/** StreamText */
export interface StreamTextProps { text: string; charsPerTick?: number; tickMs?: number; blurTail?: number; caret?: boolean; className?: string; onProgress?: () => void; onDone?: () => void; }
/** Text that streams in with a blurred tail. */
export declare const StreamText: React.FC<StreamTextProps>;

/** SegmentedControl */
export interface SegmentedControlProps<T extends string = string> { options: readonly T[]; value: T; onChange: (value: T) => void; className?: string; }
/** Segmented switch for 2-4 short options; the selected segment slides. */
export declare const SegmentedControl: <T extends string = string>(props: SegmentedControlProps<T>) => React.ReactElement;

/** GlideMenu */
export interface GlideMenuProps { children: React.ReactNode; className?: string; highlightClassName?: string; rowSelector?: string; }
/** Gliding hover highlight behind rows marked data-menu-row. */
export declare const GlideMenu: React.FC<GlideMenuProps>;

/** Icons */
export interface IconProps extends React.SVGProps<SVGSVGElement> { width?: number | string; height?: number | string; strokeWidth?: number | string; }
/** 256 iconoir icons at 16px / stroke 1.8 by default. Names: see the Icons card. */
export declare const Icons: Record<string, React.FC<IconProps>>;

/** AgentScreen */
export interface AgentScreenProps { variant?: 'Working' | 'Loading'; streamSrc?: string; }
/** A live view of an agent's screen with controls and timer. A demo with built-in content. */
export declare const AgentScreen: React.FC<AgentScreenProps>;

/** ApprovalCard */
export interface ApprovalCardProps { variant?: string; }
/** Human-in-the-loop questions the agent asks before acting. A demo with built-in content. */
export declare const ApprovalCard: React.FC<ApprovalCardProps>;

/** ChatComposer */
export interface ChatComposerProps { variant?: string; }
/** A chat panel with tabs, tool traces and a composer. A demo with built-in content. */
export declare const ChatComposer: React.FC<ChatComposerProps>;

/** CodeBlock */
export interface CodeBlockProps { variant?: 'Code' | 'Diff'; }
/** A code or diff block with line numbers and copy. A demo with built-in content. */
export declare const CodeBlock: React.FC<CodeBlockProps>;

/** ContextCards */
export interface ContextCardsProps { variant?: string; }
/** Knowledge chunks with sizes and source files. A demo with built-in content. */
export declare const ContextCards: React.FC<ContextCardsProps>;

/** DiffTable */
export interface DiffTableProps { variant?: string; }
/** A before/after table where changes are toggled row by row. A demo with built-in content. */
export declare const DiffTable: React.FC<DiffTableProps>;

/** FilterTable */
export interface FilterTableProps { variant?: string; }
/** A table with status filter tabs and counts. A demo with built-in content. */
export declare const FilterTable: React.FC<FilterTableProps>;

/** FineTuneCard */
export interface FineTuneCardProps { variant?: string; }
/** A compact properties panel: layout, size, radius, opacity. A demo with built-in content. */
export declare const FineTuneCard: React.FC<FineTuneCardProps>;

/** Flowchart */
export interface FlowchartProps { variant?: string; }
/** An automation flow of triggers and conditions on a dotted canvas. A demo with built-in content. */
export declare const Flowchart: React.FC<FlowchartProps>;

/** InsightCards */
export interface InsightCardsProps { variant?: string; }
/** Metric cards with live charts and deltas. A demo with built-in content. */
export declare const InsightCards: React.FC<InsightCardsProps>;

/** LoadingState */
export interface LoadingStateProps { variant?: 'Drive' | 'Dots' | 'Orbit' | 'Surfer'; }
/** Pixel-grid loader with shimmer and elapsed time. A demo with built-in content. */
export declare const LoadingState: React.FC<LoadingStateProps>;

/** PromptBar */
export interface PromptBarProps { variant?: 'Rounded' | 'Pill'; }
/** A prompt input with attachments, model picker and voice. A demo with built-in content. */
export declare const PromptBar: React.FC<PromptBarProps>;

/** RecommendationCard */
export interface RecommendationCardProps { variant?: string; }
/** A proposed action with confidence and accept/alternatives. A demo with built-in content. */
export declare const RecommendationCard: React.FC<RecommendationCardProps>;

/** RecordsTable */
export interface RecordsTableProps { variant?: string; rows?: unknown[]; fill?: boolean; }
/** Beautiful UI's spreadsheet-style records table with tags, selection and a calculation footer. A demo with built-in content. */
export declare const RecordsTable: React.FC<RecordsTableProps>;

/** SearchList */
export interface SearchListProps { variant?: string; }
/** A search box over a list of results with keyboard selection. A demo with built-in content. */
export declare const SearchList: React.FC<SearchListProps>;

/** SelectionActions */
export interface SelectionActionsProps { variant?: string; }
/** A floating bar of actions for a text or row selection. A demo with built-in content. */
export declare const SelectionActions: React.FC<SelectionActionsProps>;

/** SidebarNav */
export interface SidebarNavProps { variant?: string; }
/** Beautiful UI's app sidebar: workspace switcher, primary nav, a searchable list of recent items and an upgrade footer. A demo with built-in content. */
export declare const SidebarNav: React.FC<SidebarNavProps>;

/** StreamingText */
export interface StreamingTextProps { variant?: string; }
/** Streamed answer with inline sources, actions and follow-ups. A demo with built-in content. */
export declare const StreamingText: React.FC<StreamingTextProps>;

/** TaskRows */
export interface TaskRowsProps { variant?: 'Capsules' | 'List'; }
/** Agent tasks as expandable rows with status and counts. A demo with built-in content. */
export declare const TaskRows: React.FC<TaskRowsProps>;

/** ThinkingState */
export interface ThinkingStateProps { variant?: 'Steps' | 'Reasoning' | 'Search' | 'Coding'; }
/** Expandable traces: steps, reasoning, search, coding. A demo with built-in content. */
export declare const ThinkingState: React.FC<ThinkingStateProps>;

/** ToolChips */
export interface ToolChipsProps { variant?: string; }
/** Code edits and tool calls as compact chips. A demo with built-in content. */
export declare const ToolChips: React.FC<ToolChipsProps>;

/** ButtonGroup */
export interface ButtonGroupProps {
  /** Visual style variant applied to all buttons in the group */
  variant?: 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger';
  /** Size applied to all buttons in the group */
  size?: 'sm' | 'md' | 'lg';
  /** The orientation of the button group @default 'horizontal' */
  orientation?: 'horizontal' | 'vertical';
  /** Whether the button group should take full width of its container @default false */
  fullWidth?: boolean;
  /** Whether all buttons in the group are disabled (can be overridden on individual buttons) @default false */
  isDisabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Button components to group together */
  children?: React.ReactNode;
}
/** ButtonGroup.Separator */
export interface ButtonGroupSeparatorProps {
  /** Additional CSS classes */
  className?: string;
}
/** Group related buttons together with consistent styling and spacing. */
export declare const ButtonGroup: React.FC<ButtonGroupProps> & { Separator: React.FC<ButtonGroupSeparatorProps>; };

/** ToggleButton */
export interface ToggleButtonProps {
  /** Visual style variant @default 'default' */
  variant?: 'default' | 'ghost';
  /** Size of the toggle button @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** Whether the button contains only an icon @default false */
  isIconOnly?: boolean;
  /** Whether the button should take the full width of its container @default false */
  fullWidth?: boolean;
  /** Controlled selected state */
  isSelected?: boolean;
  /** Default selected state (uncontrolled) @default false */
  defaultSelected?: boolean;
  /** Whether the toggle button is disabled @default false */
  isDisabled?: boolean;
  /** Handler called when selection changes */
  onChange?: (isSelected: boolean) => void;
  /** Handler called when the button is pressed */
  onPress?: (e: PressEvent) => void;
  /** Button content or render prop */
  children?: React.ReactNode | (values: ToggleButtonRenderProps) => React.ReactNode;
}
/** An interactive toggle control for on/off or selected/unselected states. */
export declare const ToggleButton: React.FC<ToggleButtonProps>;

/** ToggleButtonGroup */
export interface ToggleButtonGroupProps {
  /** Whether one or multiple buttons can be selected @default "single" */
  selectionMode?: "single" | "multiple";
  /** Controlled selection state */
  selectedKeys?: Iterable<Key>;
  /** Default selected keys (uncontrolled) */
  defaultSelectedKeys?: Iterable<Key>;
  /** Called when selection changes */
  onSelectionChange?: (keys: Set<Key>) => void;
  /** Prevents clearing all selections @default false */
  disallowEmptySelection?: boolean;
  /** Layout direction @default "horizontal" */
  orientation?: "horizontal" | "vertical";
  /** Size propagated to child ToggleButtons @default "md" */
  size?: "sm" | "md" | "lg";
  /** Whether buttons are visually separated with gaps @default false */
  isDetached?: boolean;
  /** Whether the group fills available width @default false */
  fullWidth?: boolean;
  /** Disables all buttons in the group @default false */
  isDisabled?: boolean;
  /** Additional CSS classes */
  className?: string;
}
/** ToggleButtonGroup.Separator */
export interface ToggleButtonGroupSeparatorProps {
  /** Additional CSS classes */
  className?: string;
}
/** Groups multiple ToggleButtons into a unified control, allowing users to select one or multiple options. */
export declare const ToggleButtonGroup: React.FC<ToggleButtonGroupProps> & { Separator: React.FC<ToggleButtonGroupSeparatorProps>; };

/** CloseButton */
export interface CloseButtonProps {
  /** Visual variant of the button @default "default" */
  variant?: "default";
  /** Content to display (defaults to close icon) @default <CloseIcon /> */
  children?: ReactNode | function;
  /** Handler called when the button is pressed */
  onPress?: () => void;
  /** Whether the button is disabled @default false */
  isDisabled?: boolean;
}
/** Button component for closing dialogs, modals, or dismissing content. */
export declare const CloseButton: React.FC<CloseButtonProps>;

/** Toolbar */
export interface ToolbarProps {
  /** Whether the toolbar has a surface background with full rounding @default false */
  isAttached?: boolean;
  /** The orientation of the toolbar @default "horizontal" */
  orientation?: "horizontal" | "vertical";
  /** An accessible label for the toolbar */
  "aria-label"?: string;
  /** The id of an element that labels the toolbar */
  "aria-labelledby"?: string;
  /** Content or render prop */
  children?: React.ReactNode | (values: ToolbarRenderProps) => React.ReactNode;
  /** Additional CSS classes */
  className?: string | (values: ToolbarRenderProps) => string;
}
/** A container for interactive controls with arrow key navigation. */
export declare const Toolbar: React.FC<ToolbarProps>;

/** TextField */
export interface TextFieldProps {
  /** Child components (Label, Input, etc.) or render function. */
  children?: React.ReactNode | (values: TextFieldRenderProps) => React.ReactNode;
  /** CSS classes for styling, supports render props. */
  className?: string | (values: TextFieldRenderProps) => string;
  /** Inline styles, supports render props. */
  style?: React.CSSProperties | (values: TextFieldRenderProps) => React.CSSProperties;
  /** Whether the text field should take full width of its container @default false */
  fullWidth?: boolean;
  /** The element's unique identifier. */
  id?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TextFieldRenderProps>;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether user input is required before form submission. @default false */
  isRequired?: boolean;
  /** Whether the value is invalid. */
  isInvalid?: boolean;
  /** Custom validation function. */
  validate?: (value: string) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation or ARIA attributes. @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Server-side validation errors. */
  validationErrors?: string[];
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Current value (controlled). */
  value?: string;
  /** Default value (uncontrolled). */
  defaultValue?: string;
  /** Handler called when the value changes. */
  onChange?: (value: string) => void;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Whether the input can be selected but not changed. */
  isReadOnly?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Name of the input element, for HTML form submission. */
  name?: string;
  /** Whether the element should receive focus on render. */
  autoFocus?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Accessibility label when no visible label is present. */
  "aria-label"?: string;
  /** ID of elements that label this field. */
  "aria-labelledby"?: string;
  /** ID of elements that describe this field. */
  "aria-describedby"?: string;
  /** ID of elements with additional details. */
  "aria-details"?: string;
}
/** Composition-friendly text fields with labels, descriptions, and inline validation. */
export declare const TextField: React.FC<TextFieldProps>;

/** Input */
export interface InputProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Input type (text, email, password, number, etc.). @default "text" */
  type?: string;
  /** Controlled value. */
  value?: string;
  /** Uncontrolled initial value. */
  defaultValue?: string;
  /** Change handler. */
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  /** Placeholder text. */
  placeholder?: string;
  /** Disables the input. @default false */
  disabled?: boolean;
  /** Makes the input read-only. @default false */
  readOnly?: boolean;
  /** Marks the input as required. @default false */
  required?: boolean;
  /** Name for form submission. */
  name?: string;
  /** Autocomplete hint for the browser. */
  autoComplete?: string;
  /** Maximum number of characters. */
  maxLength?: number;
  /** Minimum number of characters. */
  minLength?: number;
  /** Regex pattern for validation. */
  pattern?: string;
  /** Minimum value (for number/date inputs). */
  min?: number | string;
  /** Maximum value (for number/date inputs). */
  max?: number | string;
  /** Stepping interval (for number inputs). */
  step?: number | string;
  /** Whether the input should take full width of its container @default false */
  fullWidth?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
}
/** Primitive single-line text input component that accepts standard HTML attributes. */
export declare const Input: React.FC<InputProps>;

/** TextArea */
export interface TextAreaProps {
  /** Tailwind classes merged with the base styles. */
  className?: string;
  /** Number of visible text lines. @default 3 */
  rows?: number;
  /** Visible width of the text control. */
  cols?: number;
  /** Controlled value for the textarea. */
  value?: string;
  /** Initial uncontrolled value. */
  defaultValue?: string;
  /** Change handler. */
  onChange?: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  /** Placeholder text. */
  placeholder?: string;
  /** Disables the textarea. @default false */
  disabled?: boolean;
  /** Makes the textarea read-only. @default false */
  readOnly?: boolean;
  /** Marks the textarea as required. @default false */
  required?: boolean;
  /** Name for form submission. */
  name?: string;
  /** Autocomplete hint for the browser. */
  autoComplete?: string;
  /** Maximum number of characters. */
  maxLength?: number;
  /** Minimum number of characters. */
  minLength?: number;
  /** How text wraps when submitted. */
  wrap?: 'soft' | 'hard';
  /** Whether the textarea should take full width of its container @default false */
  fullWidth?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
}
/** Primitive multiline text input component that accepts standard HTML attributes. */
export declare const TextArea: React.FC<TextAreaProps>;

/** InputGroup */
export interface InputGroupProps {
  /** Child components (Input, TextArea, Prefix, Suffix) or render function. */
  children?: React.ReactNode | (values: GroupRenderProps) => React.ReactNode;
  /** CSS classes for styling, supports render props. */
  className?: string | (values: GroupRenderProps) => string;
  /** Inline styles, supports render props. */
  style?: React.CSSProperties | (values: GroupRenderProps) => React.CSSProperties;
  /** Whether the input group should take full width of its container @default false */
  fullWidth?: boolean;
  /** The element's unique identifier. */
  id?: string;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Accessibility label when no visible label is present. */
  "aria-label"?: string;
  /** ID of elements that label this group. */
  "aria-labelledby"?: string;
  /** ID of elements that describe this group. */
  "aria-describedby"?: string;
  /** ID of elements with additional details. */
  "aria-details"?: string;
  /** Accessibility role for the group. Use 'region' for important content, 'presentation' for visual-only grouping. @default 'group' */
  role?: 'group' | 'region' | 'presentation';
}
/** Group related input controls with prefix and suffix elements for enhanced form fields. */
export declare const InputGroup: React.FC<InputGroupProps>;

/** NumberField */
export interface NumberFieldProps {
  /** Child components (Label, Group, Input, etc.) or render function. */
  children?: React.ReactNode | (values: NumberFieldRenderProps) => React.ReactNode;
  /** CSS classes for styling, supports render props. */
  className?: string | (values: NumberFieldRenderProps) => string;
  /** Inline styles, supports render props. */
  style?: React.CSSProperties | (values: NumberFieldRenderProps) => React.CSSProperties;
  /** Whether the number field should take full width of its container @default false */
  fullWidth?: boolean;
  /** The element's unique identifier. */
  id?: string;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, NumberFieldRenderProps>;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Current value (controlled). */
  value?: number;
  /** Default value (uncontrolled). */
  defaultValue?: number;
  /** Handler called when the value changes. */
  onChange?: (value: number | undefined) => void;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Options for formatting numbers (currency, percent, decimal, unit). */
  formatOptions?: Intl.NumberFormatOptions;
  /** Locale for number formatting. */
  locale?: string;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether user input is required before form submission. @default false */
  isRequired?: boolean;
  /** Whether the value is invalid. */
  isInvalid?: boolean;
  /** Custom validation function. */
  validate?: (value: number) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation or ARIA attributes. @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Server-side validation errors. */
  validationErrors?: string[];
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Minimum allowed value. */
  minValue?: number;
  /** Maximum allowed value. */
  maxValue?: number;
  /** Step value for increment/decrement operations. @default 1 */
  step?: number;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Whether the input can be selected but not changed. */
  isReadOnly?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Name of the input element, for HTML form submission. */
  name?: string;
  /** Whether the element should receive focus on render. */
  autoFocus?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Accessibility label when no visible label is present. */
  "aria-label"?: string;
  /** ID of elements that label this field. */
  "aria-labelledby"?: string;
  /** ID of elements that describe this field. */
  "aria-describedby"?: string;
  /** ID of elements with additional details. */
  "aria-details"?: string;
}
/** Number input fields with increment/decrement buttons, validation, and internationalized formatting. */
export declare const NumberField: React.FC<NumberFieldProps>;

/** SearchField */
export interface SearchFieldProps {
  /** Child components (Label, Group, Input, etc.) or render function. */
  children?: React.ReactNode | (values: SearchFieldRenderProps) => React.ReactNode;
  /** CSS classes for styling, supports render props. */
  className?: string | (values: SearchFieldRenderProps) => string;
  /** Inline styles, supports render props. */
  style?: React.CSSProperties | (values: SearchFieldRenderProps) => React.CSSProperties;
  /** Whether the search field should take full width of its container @default false */
  fullWidth?: boolean;
  /** The element's unique identifier. */
  id?: string;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, SearchFieldRenderProps>;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Current value (controlled). */
  value?: string;
  /** Default value (uncontrolled). */
  defaultValue?: string;
  /** Handler called when the value changes. */
  onChange?: (value: string) => void;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether user input is required before form submission. @default false */
  isRequired?: boolean;
  /** Whether the value is invalid. */
  isInvalid?: boolean;
  /** Custom validation function. */
  validate?: (value: string) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation or ARIA attributes. @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Server-side validation errors. */
  validationErrors?: string[];
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Whether the input can be selected but not changed. */
  isReadOnly?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Name of the input element, for HTML form submission. */
  name?: string;
  /** Whether the element should receive focus on render. */
  autoFocus?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Handler called when the user submits the search (Enter key). */
  onSubmit?: (value: string) => void;
  /** Handler called when the clear button is pressed. */
  onClear?: () => void;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Accessibility label when no visible label is present. */
  "aria-label"?: string;
  /** ID of elements that label this field. */
  "aria-labelledby"?: string;
  /** ID of elements that describe this field. */
  "aria-describedby"?: string;
  /** ID of elements with additional details. */
  "aria-details"?: string;
}
/** Search input field with clear button and search icon. */
export declare const SearchField: React.FC<SearchFieldProps>;

/** InputOTP */
export interface InputOTPProps {
  /** **Required.** Number of input slots. */
  maxLength?: number;
  /** Controlled value (uncontrolled if not provided). */
  value?: string;
  /** Handler called when the value changes. */
  onChange?: (value: string) => void;
  /** Handler called when all slots are filled. */
  onComplete?: (value: string) => void;
  /** Additional CSS classes for the container. */
  className?: string;
  /** CSS classes for the inner container. */
  containerClassName?: string;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** InputOTP.Group, InputOTP.Slot, and InputOTP.Separator components. */
  children?: React.ReactNode;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether the input is disabled. @default false */
  isDisabled?: boolean;
  /** Whether the input is in an invalid state. @default false */
  isInvalid?: boolean;
  /** Server-side or custom validation errors. */
  validationErrors?: string[];
  /** HTML5 validation details. */
  validationDetails?: ValidityState;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Regex pattern for allowed characters (e.g., REGEXP_ONLY_DIGITS). */
  pattern?: string;
  /** Text alignment within slots. @default 'left' */
  textAlign?: 'left' | 'center' | 'right';
  /** Virtual keyboard type on mobile devices. @default 'numeric' */
  inputMode?: 'numeric' | 'text' | 'decimal' | 'tel' | 'search' | 'email' | 'url';
  /** Placeholder text for empty slots. */
  placeholder?: string;
  /** Transform pasted text (e.g., remove hyphens). */
  pasteTransformer?: (text: string) => string;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Name attribute for form submission. */
  name?: string;
  /** Whether to focus the first slot on mount. */
  autoFocus?: boolean;
}
/** InputOTP.Group */
export interface InputOTPGroupProps {
  /** Additional CSS classes for the group. */
  className?: string;
  /** InputOTP.Slot components. */
  children?: React.ReactNode;
}
/** InputOTP.Slot */
export interface InputOTPSlotProps {
  /** **Required.** Zero-based index of the slot. */
  index?: number;
  /** Additional CSS classes for the slot. */
  className?: string;
}
/** InputOTP.Separator */
export interface InputOTPSeparatorProps {
  /** Additional CSS classes for the separator. */
  className?: string;
}
/** A one-time password input component for verification codes and secure authentication. */
export declare const InputOTP: React.FC<InputOTPProps> & { Group: React.FC<InputOTPGroupProps>; Slot: React.FC<InputOTPSlotProps>; Separator: React.FC<InputOTPSeparatorProps>; };

/** Label */
export interface LabelProps {
  /** The id of the element the label is associated with */
  htmlFor?: string;
  /** Whether to display a required indicator @default false */
  isRequired?: boolean;
  /** Whether the label is in a disabled state @default false */
  isDisabled?: boolean;
  /** Whether the label is in an invalid state @default false */
  isInvalid?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** The content of the label */
  children?: ReactNode;
}
/** Renders an accessible label associated with form controls. */
export declare const Label: React.FC<LabelProps>;

/** Description */
export interface DescriptionProps {
  /** Additional CSS classes */
  className?: string;
  /** The content of the description */
  children?: ReactNode;
}
/** Provides supplementary text for form fields and other components. */
export declare const Description: React.FC<DescriptionProps>;

/** FieldError */
export interface FieldErrorProps {
  /** Additional CSS classes */
  className?: string;
  /** Error message content or render function */
  children?: ReactNode | ((validation: ValidationResult) => ReactNode);
}
/** Displays validation error messages for form fields. */
export declare const FieldError: React.FC<FieldErrorProps>;

/** ErrorMessage */
export interface ErrorMessageProps {
  /** Additional CSS classes */
  className?: string;
  /** The error message content */
  children?: ReactNode;
}
/** A low-level error message component for displaying errors. */
export declare const ErrorMessage: React.FC<ErrorMessageProps>;

/** Form */
export interface FormProps {
  /** The URL to submit the form data to. */
  action?: string | FormHTMLAttributes['action'];
  /** Tailwind CSS classes applied to the form element. */
  className?: string;
  /** Form content (fields, buttons, etc.). */
  children?: React.ReactNode;
  /** The encoding type for form data submission. */
  encType?: 'application/x-www-form-urlencoded' | 'multipart/form-data' | 'text/plain';
  /** The HTTP method to use when submitting the form. */
  method?: 'get' | 'post';
  /** Handler called when the form validation fails. By default, the first invalid field will be focused. Use preventDefault() to customize focus behavior. */
  onInvalid?: (event: SyntheticEvent<HTMLFormElement>) => void;
  /** Handler called when the form is reset. */
  onReset?: (event: SyntheticEvent<HTMLFormElement>) => void;
  /** Handler called when the form is submitted. */
  onSubmit?: (event: SyntheticEvent<HTMLFormElement>) => void;
  /** Where to display the response after submitting the form. */
  target?: '_self' | '_blank' | '_parent' | '_top';
  /** Whether to use native HTML validation or ARIA validation. 'native' blocks form submission, 'aria' displays errors in realtime. @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Server-side validation errors mapped by field name. Displayed immediately and cleared when user modifies the field. */
  validationErrors?: ValidationErrors;
  /** Accessibility label for the form. */
  "aria-label"?: string;
  /** ID of element that labels the form. Creates a form landmark when provided. */
  "aria-labelledby"?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Wrapper component for form validation and submission handling. */
export declare const Form: React.FC<FormProps>;

/** Fieldset */
export interface FieldsetProps {
  /** Tailwind CSS classes applied to the root element. */
  className?: string;
  /** Fieldset content (legend, groups, descriptions, actions). */
  children?: React.ReactNode;
  /** Disables every control in the fieldset, including React Aria primitives that render as <div> (RadioGroup, CheckboxGroup, Slider). @default false */
  disabled?: boolean;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Fieldset.Legend */
export interface FieldsetLegendProps {
  /** Tailwind classes for the legend element. */
  className?: string;
  /** Legend content, usually plain text. */
  children?: React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Fieldset.Group */
export interface FieldsetGroupProps {
  /** Layout and spacing classes for grouped fields. */
  className?: string;
  /** Form controls to group inside the fieldset. */
  children?: React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Fieldset.Actions */
export interface FieldsetActionsProps {
  /** Tailwind classes to align action buttons or text. */
  className?: string;
  /** Action buttons or helper text. */
  children?: React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Group related form controls with legends, descriptions, and actions. */
export declare const Fieldset: React.FC<FieldsetProps> & { Legend: React.FC<FieldsetLegendProps>; Group: React.FC<FieldsetGroupProps>; Actions: React.FC<FieldsetActionsProps>; };

/** Checkbox */
export interface CheckboxProps {
  /** Whether the checkbox is checked @default false */
  isSelected?: boolean;
  /** Whether the checkbox is checked by default (uncontrolled) @default false */
  defaultSelected?: boolean;
  /** Whether the checkbox is in an indeterminate state @default false */
  isIndeterminate?: boolean;
  /** Whether the checkbox is disabled @default false */
  isDisabled?: boolean;
  /** Whether the checkbox is invalid @default false */
  isInvalid?: boolean;
  /** Whether the checkbox is read only @default false */
  isReadOnly?: boolean;
  /** Whether the checkbox must be selected @default false */
  isRequired?: boolean;
  /** Custom validation function */
  validate?: (value: boolean) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation or ARIA @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** The name of the input element, used when submitting an HTML form */
  name?: string;
  /** The value of the input element, used when submitting an HTML form */
  value?: string;
  /** Handler called when the checkbox value changes */
  onChange?: (isSelected: boolean) => void;
  /** Checkbox content or field render prop */
  children?: React.ReactNode | (values: CheckboxFieldRenderProps) => React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, CheckboxFieldRenderProps>;
}
/** Checkbox.Content */
export interface CheckboxContentProps {
  /** Button content (control + label), or a button render prop */
  children?: React.ReactNode | (values: CheckboxButtonRenderProps) => React.ReactNode;
  /** Classes applied to the clickable label */
  className?: string | (values: CheckboxButtonRenderProps) => string;
}
/** Checkboxes allow users to select multiple items from a list of individual items, or to mark one individual item as selected. */
export declare const Checkbox: React.FC<CheckboxProps> & { Content: React.FC<CheckboxContentProps>; };

/** CheckboxGroup */
export interface CheckboxGroupProps {
  /** The current selected values (controlled) */
  value?: string[];
  /** The default selected values (uncontrolled) */
  defaultValue?: string[];
  /** Handler called when the selected values change */
  onChange?: (value: string[]) => void;
  /** Whether the checkbox group is disabled @default false */
  isDisabled?: boolean;
  /** Whether the checkbox group is required @default false */
  isRequired?: boolean;
  /** Whether the checkbox group is read only @default false */
  isReadOnly?: boolean;
  /** Whether the checkbox group is in an invalid state @default false */
  isInvalid?: boolean;
  /** The name of the checkbox group, used when submitting an HTML form */
  name?: string;
  /** Checkbox group content or render prop */
  children?: React.ReactNode | (values: CheckboxGroupRenderProps) => React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, CheckboxGroupRenderProps>;
}
/** A checkbox group component for managing multiple checkbox selections. */
export declare const CheckboxGroup: React.FC<CheckboxGroupProps>;

/** RadioGroup */
export interface RadioGroupProps {
  /** The current value (controlled) */
  value?: string;
  /** The default value (uncontrolled) */
  defaultValue?: string;
  /** Handler called when the value changes */
  onChange?: (value: string) => void;
  /** Whether the radio group is disabled @default false */
  isDisabled?: boolean;
  /** Whether the radio group is required @default false */
  isRequired?: boolean;
  /** Whether the radio group is read only @default false */
  isReadOnly?: boolean;
  /** Whether the radio group is in an invalid state @default false */
  isInvalid?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** The name of the radio group, used when submitting an HTML form */
  name?: string;
  /** The orientation of the radio group @default 'vertical' */
  orientation?: 'horizontal' | 'vertical';
  /** Radio group content or render prop */
  children?: React.ReactNode | (values: RadioGroupRenderProps) => React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, RadioGroupRenderProps>;
}
/** Radio group for selecting a single option from a list. */
export declare const RadioGroup: React.FC<RadioGroupProps>;

/** Slider */
export interface SliderProps {
  /** The current value (controlled) */
  value?: number | number[];
  /** The default value (uncontrolled) */
  defaultValue?: number | number[];
  /** Handler called when the value changes */
  onChange?: (value: number | number[]) => void;
  /** Handler called when dragging ends */
  onChangeEnd?: (value: number | number[]) => void;
  /** The slider's minimum value @default 0 */
  minValue?: number;
  /** The slider's maximum value @default 100 */
  maxValue?: number;
  /** Value increment and spacing between dots when Slider.Steps is present @default 1 */
  step?: number;
  /** The display format of the value label */
  formatOptions?: Intl.NumberFormatOptions;
  /** The orientation of the slider @default "horizontal" */
  orientation?: "horizontal" | "vertical";
  /** Whether the slider is disabled */
  isDisabled?: boolean;
  /** Accessibility label for the slider */
  "aria-label"?: string;
  /** ID of element that labels the slider */
  "aria-labelledby"?: string;
  /** Additional CSS classes */
  className?: string;
  /** Slider content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, SliderRenderProps>;
}
/** Slider.Output */
export interface SliderOutputProps {
  /** Additional CSS classes */
  className?: string;
  /** Output content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, SliderOutputRenderProps>;
}
/** Slider.Track */
export interface SliderTrackProps {
  /** Additional CSS classes */
  className?: string;
  /** Track content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, SliderTrackRenderProps>;
}
/** Slider.Fill */
export interface SliderFillProps {
  /** Additional CSS classes */
  className?: string;
  /** Inline styles */
  style?: CSSProperties;
}
/** Slider.Thumb */
export interface SliderThumbProps {
  /** Index of the thumb within the slider @default 0 */
  index?: number;
  /** Whether this thumb is disabled */
  isDisabled?: boolean;
  /** The name of the input element, used when submitting an HTML form */
  name?: string;
  /** Additional CSS classes */
  className?: string;
  /** Thumb content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, SliderThumbRenderProps>;
}
/** Slider.Steps */
export interface SliderStepsProps {
  /** Additional CSS classes for the container */
  className?: string;
  /** Inline styles for the container */
  style?: CSSProperties;
  /** Overrides the default DOM element with a custom render function */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Slider.Marks */
export interface SliderMarksProps {
  /** Mark labels */
  children?: ReactNode;
  /** Additional CSS classes for the container */
  className?: string;
  /** Inline styles for the container */
  style?: CSSProperties;
  /** Overrides the default DOM element with a custom render function */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Slider.Mark */
export interface SliderMarkProps {
  /** Value at which to position the label; non-finite or out-of-bounds values are not rendered @default Required */
  value?: number;
  /** Custom label content; otherwise uses the slider's locale and formatOptions @default Formatted value */
  children?: ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Additional inline styles; value positioning is managed automatically */
  style?: CSSProperties;
  /** Overrides the default DOM element with a custom render function */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** A slider allows a user to select one or more values within a range. */
export declare const Slider: React.FC<SliderProps> & { Output: React.FC<SliderOutputProps>; Track: React.FC<SliderTrackProps>; Fill: React.FC<SliderFillProps>; Thumb: React.FC<SliderThumbProps>; Steps: React.FC<SliderStepsProps>; Marks: React.FC<SliderMarksProps>; Mark: React.FC<SliderMarkProps>; };

/** Select */
export interface SelectProps {
  /** Temporary text that occupies the select when it is empty @default 'Select an item' */
  placeholder?: string;
  /** Whether single or multiple selection is enabled @default "single" */
  selectionMode?: "single" | "multiple";
  /** Sets the open state of the menu (controlled) */
  isOpen?: boolean;
  /** Sets the default open state of the menu (uncontrolled) */
  defaultOpen?: boolean;
  /** Handler called when the open state changes */
  onOpenChange?: (isOpen: boolean) => void;
  /** Keys of disabled items */
  disabledKeys?: Iterable<Key>;
  /** Whether the select is disabled */
  isDisabled?: boolean;
  /** Current value (controlled) */
  value?: Key | Key[] | null;
  /** Default value (uncontrolled) */
  defaultValue?: Key | Key[] | null;
  /** Handler called when the value changes */
  onChange?: (value: Key | Key[] | null) => void;
  /** Handler called when the selection is cleared */
  onClear?: () => void;
  /** Whether user input is required */
  isRequired?: boolean;
  /** Whether the select value is invalid */
  isInvalid?: boolean;
  /** The name of the input, used when submitting an HTML form */
  name?: string;
  /** Describes the type of autocomplete functionality */
  autoComplete?: string;
  /** Whether the select should take full width of its container @default false */
  fullWidth?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** Additional CSS classes */
  className?: string;
  /** Select content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, SelectRenderProps>;
}
/** Select.Trigger */
export interface SelectTriggerProps {
  /** Additional CSS classes */
  className?: string;
  /** Trigger content or render function */
  children?: ReactNode | RenderFunction;
}
/** Select.Value */
export interface SelectValueProps {
  /** Additional CSS classes */
  className?: string;
  /** Value content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, SelectValueRenderProps>;
}
/** Select.Indicator */
export interface SelectIndicatorProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom indicator content */
  children?: ReactNode;
}
/** Select.ClearButton */
export interface SelectClearButtonProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom content, replacing the default icon */
  children?: ReactNode;
  /** Handler called when the control is clicked */
  onClick?: (e: MouseEvent) => void;
}
/** Select.Popover */
export interface SelectPopoverProps {
  /** Placement of the popover relative to the trigger @default "bottom" */
  placement?: "bottom" | "bottom left" | "bottom right" | "bottom start" | "bottom end" | "top" | "top left" | "top right" | "top start" | "top end" | "left" | "left top" | "left bottom" | "start" | "start top" | "start bottom" | "right" | "right top" | "right bottom" | "end" | "end top" | "end bottom";
  /** Additional CSS classes */
  className?: string;
  /** Content children */
  children?: ReactNode;
}
/** A select displays a collapsible list of options and allows a user to select one of them. */
export declare const Select: React.FC<SelectProps> & { Trigger: React.FC<SelectTriggerProps>; Value: React.FC<SelectValueProps>; Indicator: React.FC<SelectIndicatorProps>; ClearButton: React.FC<SelectClearButtonProps>; Popover: React.FC<SelectPopoverProps>; };

/** ComboBox */
export interface ComboBoxProps {
  /** Current input value (controlled) */
  inputValue?: string;
  /** Default input value (uncontrolled) */
  defaultInputValue?: string;
  /** Handler called when the input value changes */
  onInputChange?: (value: string) => void;
  /** Whether single or multiple selection is enabled @default "single" */
  selectionMode?: "single" | "multiple";
  /** Current selected key (controlled, single selection) */
  selectedKey?: Key | null;
  /** Default selected key (uncontrolled, single selection) */
  defaultSelectedKey?: Key | null;
  /** Handler called when the selection changes (single selection) */
  onSelectionChange?: (key: Key | null) => void;
  /** The currently selected keys (controlled). Key[] when selectionMode="multiple" */
  value?: Key | null | Key[];
  /** The initial selected keys (uncontrolled). Key[] when selectionMode="multiple" */
  defaultValue?: Key | null | Key[];
  /** Handler called when the selection changes */
  onChange?: (value: Key | null | Key[]) => void;
  /** The items to display in the listbox */
  items?: Iterable<T>;
  /** Keys of disabled items */
  disabledKeys?: Iterable<Key>;
  /** Custom filter function for filtering items */
  defaultFilter?: (text: string, inputValue: string) => boolean;
  /** Whether the ComboBox is disabled */
  isDisabled?: boolean;
  /** Whether the input can be selected but not changed by the user */
  isReadOnly?: boolean;
  /** Whether user input is required */
  isRequired?: boolean;
  /** Whether the ComboBox value is invalid */
  isInvalid?: boolean;
  /** A function that returns an error message if a given value is invalid. Validation errors are displayed to the user when the form is submitted if validationBehavior="native". For realtime validation, use the isInvalid prop instead */
  validate?: (value: ComboBoxValidationValue) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation to prevent form submission when the value is missing or invalid, or mark the field as required or invalid via ARIA @default "native" */
  validationBehavior?: "native" | "aria";
  /** The name of the input, used when submitting an HTML form */
  name?: string;
  /** The id of a <form> element to associate the input with */
  form?: string;
  /** Whether the text or key of the selected item is submitted as part of an HTML form. When allowsCustomValue is true, this option does not apply and the text is always submitted @default "key" */
  formValue?: "text" | "key";
  /** Describes the type of autocomplete functionality */
  autoComplete?: string;
  /** Whether the element should receive focus on render */
  autoFocus?: boolean;
  /** Whether the ComboBox allows custom values not in the list */
  allowsCustomValue?: boolean;
  /** Whether the ComboBox allows an empty collection */
  allowsEmptyCollection?: boolean;
  /** The interaction required to display the ComboBox menu @default "focus" */
  menuTrigger?: "focus" | "input" | "manual";
  /** Whether keyboard navigation is circular */
  shouldFocusWrap?: boolean;
  /** Whether the ComboBox should take full width of its container @default false */
  fullWidth?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** Additional CSS classes */
  className?: string;
  /** ComboBox content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ComboBoxRenderProps>;
}
/** ComboBox.InputGroup */
export interface ComboBoxInputGroupProps {
  /** Additional CSS classes */
  className?: string;
  /** InputGroup content */
  children?: ReactNode;
}
/** ComboBox.Value */
export interface ComboBoxValueProps {
  /** A value to display when no items are selected */
  placeholder?: ReactNode;
  /** Additional CSS classes */
  className?: string | (values: ComboBoxValueRenderProps) => string;
  /** Custom render function for the selected values */
  children?: ReactNode | (values: ComboBoxValueRenderProps) => ReactNode;
}
/** ComboBox.Trigger */
export interface ComboBoxTriggerProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom trigger content */
  children?: ReactNode;
}
/** ComboBox.Popover */
export interface ComboBoxPopoverProps {
  /** Placement of the popover relative to the trigger @default "bottom" */
  placement?: "bottom" | "bottom left" | "bottom right" | "bottom start" | "bottom end" | "top" | "top left" | "top right" | "top start" | "top end" | "left" | "left top" | "left bottom" | "start" | "start top" | "start bottom" | "right" | "right top" | "right bottom" | "end" | "end top" | "end bottom";
  /** Additional CSS classes */
  className?: string;
  /** Content children */
  children?: ReactNode;
}
/** A combo box combines a text input with a listbox, allowing users to filter a list of options to items matching a query. */
export declare const ComboBox: React.FC<ComboBoxProps> & { InputGroup: React.FC<ComboBoxInputGroupProps>; Value: React.FC<ComboBoxValueProps>; Trigger: React.FC<ComboBoxTriggerProps>; Popover: React.FC<ComboBoxPopoverProps>; };

/** Autocomplete */
export interface AutocompleteProps {
  /** Temporary text that occupies the autocomplete when it is empty @default 'Select an item' */
  placeholder?: string;
  /** Whether single or multiple selection is enabled @default "single" */
  selectionMode?: "single" | "multiple";
  /** Whether the autocomplete allows an empty collection. When true, the autocomplete can function even with no items. @default false */
  allowsEmptyCollection?: boolean;
  /** Sets the open state of the popover (controlled) */
  isOpen?: boolean;
  /** Sets the default open state of the popover (uncontrolled) */
  defaultOpen?: boolean;
  /** Handler called when the open state changes */
  onOpenChange?: (isOpen: boolean) => void;
  /** Keys of disabled items */
  disabledKeys?: Iterable<Key>;
  /** Whether the autocomplete is disabled */
  isDisabled?: boolean;
  /** Current value (controlled) */
  value?: Key | Key[] | null;
  /** Default value (uncontrolled) */
  defaultValue?: Key | Key[] | null;
  /** Handler called when the value changes */
  onChange?: (value: Key | Key[] | null) => void;
  /** Whether user input is required */
  isRequired?: boolean;
  /** Whether the autocomplete value is invalid */
  isInvalid?: boolean;
  /** The name of the input, used when submitting an HTML form */
  name?: string;
  /** Whether the autocomplete should take full width of its container @default false */
  fullWidth?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** Additional CSS classes */
  className?: string;
  /** Autocomplete content or render function */
  children?: ReactNode | RenderFunction;
}
/** Autocomplete.Trigger */
export interface AutocompleteTriggerProps {
  /** Additional CSS classes */
  className?: string;
  /** Trigger content or render function */
  children?: ReactNode | RenderFunction;
}
/** Autocomplete.Value */
export interface AutocompleteValueProps {
  /** Additional CSS classes */
  className?: string;
  /** Value content or render function */
  children?: ReactNode | RenderFunction;
}
/** Autocomplete.Indicator */
export interface AutocompleteIndicatorProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom indicator content */
  children?: ReactNode;
}
/** Autocomplete.ClearButton */
export interface AutocompleteClearButtonProps {
  /** Additional CSS classes */
  className?: string;
  /** Handler called when button is clicked */
  onClick?: (e: MouseEvent) => void;
  /** Ref to the clear button element */
  ref?: RefObject<HTMLButtonElement>;
}
/** Autocomplete.Popover */
export interface AutocompletePopoverProps {
  /** Placement of the popover relative to the trigger @default "bottom" */
  placement?: "bottom" | "bottom left" | "bottom right" | "bottom start" | "bottom end" | "top" | "top left" | "top right" | "top start" | "top end" | "left" | "left top" | "left bottom" | "start" | "start top" | "start bottom" | "right" | "right top" | "right bottom" | "end" | "end top" | "end bottom";
  /** Additional CSS classes */
  className?: string;
  /** Content children */
  children?: ReactNode;
}
/** Autocomplete.Filter */
export interface AutocompleteFilterProps {
  /** Custom filter function */
  filter?: (text: string, input: string) => boolean;
  /** Controlled input value */
  inputValue?: string;
  /** Handler called when input value changes */
  onInputChange?: (value: string) => void;
  /** Filter content (SearchField and ListBox) */
  children?: ReactNode;
}
/** An autocomplete combines a select with filtering, allowing users to search and select from a list of options. */
export declare const Autocomplete: React.FC<AutocompleteProps> & { Trigger: React.FC<AutocompleteTriggerProps>; Value: React.FC<AutocompleteValueProps>; Indicator: React.FC<AutocompleteIndicatorProps>; ClearButton: React.FC<AutocompleteClearButtonProps>; Popover: React.FC<AutocompletePopoverProps>; Filter: React.FC<AutocompleteFilterProps>; };

/** ListBox */
export interface ListBoxProps {
  /** Accessibility label for the listbox */
  "aria-label"?: string;
  /** ID of element that labels the listbox */
  "aria-labelledby"?: string;
  /** Selection behavior @default "single" */
  selectionMode?: "none" | "single" | "multiple";
  /** Controlled selected keys */
  selectedKeys?: Selection;
  /** Initial selected keys */
  defaultSelectedKeys?: Selection;
  /** Handler called when selection changes */
  onSelectionChange?: (keys: Selection) => void;
  /** Keys of disabled items */
  disabledKeys?: Iterable<Key>;
  /** Handler called when an item is activated */
  onAction?: (key: Key) => void;
  /** Visual variant @default "default" */
  variant?: "default" | "danger";
  /** Additional CSS classes */
  className?: string;
  /** ListBox items and sections */
  children?: ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ListBoxRenderProps>;
}
/** ListBox.Item */
export interface ListBoxItemProps {
  /** Unique identifier for the item */
  id?: Key;
  /** Text value for accessibility and typeahead */
  textValue?: string;
  /** Whether this item is disabled @default false */
  isDisabled?: boolean;
  /** Visual variant @default "default" */
  variant?: "default" | "danger";
  /** Additional CSS classes */
  className?: string;
  /** Item content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: (props: DetailedHTMLProps<LinkWithRequiredHref, HTMLAnchorElement> | React.JSX.IntrinsicElements[keyof React.JSX.IntrinsicElements], renderProps: ListBoxItemRenderProps) => ReactElement;
}
/** ListBox.ItemIndicator */
export interface ListBoxItemIndicatorProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom indicator content or render function */
  children?: ReactNode | RenderFunction;
}
/** ListBox.Section */
export interface ListBoxSectionProps {
  /** Additional CSS classes */
  className?: string;
  /** Section content including Header and Items */
  children?: ReactNode;
}
/** A listbox displays a list of options and allows a user to select one or more of them. */
export declare const ListBox: React.FC<ListBoxProps> & { Item: React.FC<ListBoxItemProps>; ItemIndicator: React.FC<ListBoxItemIndicatorProps>; Section: React.FC<ListBoxSectionProps>; };

/** TagGroup */
export interface TagGroupProps {
  /** The type of selection that is allowed @default "none" */
  selectionMode?: "none" | "single" | "multiple";
  /** The currently selected keys (controlled) */
  selectedKeys?: Selection;
  /** The initial selected keys (uncontrolled) */
  defaultSelectedKeys?: Selection;
  /** Handler called when the selection changes */
  onSelectionChange?: (keys: Selection) => void;
  /** Keys of disabled tags */
  disabledKeys?: Iterable<Key>;
  /** Whether the tag group is disabled */
  isDisabled?: boolean;
  /** Handler called when tags are removed */
  onRemove?: (keys: Set<Key>) => void;
  /** Size of the tags in the group @default "md" */
  size?: "sm" | "md" | "lg";
  /** Visual variant of the tags @default "default" */
  variant?: "default" | "surface";
  /** Additional CSS classes */
  className?: string;
  /** TagGroup content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** TagGroup.List */
export interface TagGroupListProps {
  /** The items to display in the tag list */
  items?: Iterable<T>;
  /** Function to render when the list is empty */
  renderEmptyState?: () => ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** TagList content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TagListRenderProps>;
}
/** A focusable list of tags with support for keyboard navigation, selection, and removal. */
export declare const TagGroup: React.FC<TagGroupProps> & { List: React.FC<TagGroupListProps>; };

/** DateField */
export interface DateFieldProps {
  /** Child components (Label, DateField.Group, etc.) or render function. */
  children?: React.ReactNode | (values: DateFieldRenderProps) => React.ReactNode;
  /** CSS classes for styling, supports render props. */
  className?: string | (values: DateFieldRenderProps) => string;
  /** Inline styles, supports render props. */
  style?: React.CSSProperties | (values: DateFieldRenderProps) => React.CSSProperties;
  /** Whether the date field should take full width of its container @default false */
  fullWidth?: boolean;
  /** The element's unique identifier. */
  id?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, DateFieldRenderProps>;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Current value (controlled). Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  value?: DateValue | null;
  /** Default value (uncontrolled). Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  defaultValue?: DateValue | null;
  /** Handler called when the value changes. */
  onChange?: (value: DateValue | null) => void;
  /** Placeholder date that influences the format of the placeholder. */
  placeholderValue?: DateValue | null;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether user input is required before form submission. @default false */
  isRequired?: boolean;
  /** Whether the value is invalid. */
  isInvalid?: boolean;
  /** The minimum allowed date that a user may select. Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  minValue?: DateValue | null;
  /** The maximum allowed date that a user may select. Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  maxValue?: DateValue | null;
  /** Callback that is called for each date. If it returns true, the date is unavailable. */
  isDateUnavailable?: (date: DateValue) => boolean;
  /** Custom validation function. */
  validate?: (value: DateValue) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation or ARIA attributes. @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Determines the smallest unit displayed. Defaults to "day" for dates, "minute" for times. */
  granularity?: Granularity;
  /** Whether to display time in 12 or 24 hour format. By default, determined by locale. */
  hourCycle?: 12 | 24;
  /** Whether to hide the time zone abbreviation. @default false */
  hideTimeZone?: boolean;
  /** Whether to always show leading zeros in month, day, and hour fields. */
  shouldForceLeadingZeros?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Whether the input can be selected but not changed. */
  isReadOnly?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Name of the input element, for HTML form submission. Submits as ISO 8601 string. */
  name?: string;
  /** Whether the element should receive focus on render. */
  autoFocus?: boolean;
  /** Type of autocomplete functionality the input should provide. */
  autoComplete?: string;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Accessibility label when no visible label is present. */
  "aria-label"?: string;
  /** ID of elements that label this field. */
  "aria-labelledby"?: string;
  /** ID of elements that describe this field. */
  "aria-describedby"?: string;
  /** ID of elements with additional details. */
  "aria-details"?: string;
}
/** DateField.Group */
export interface DateFieldGroupProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Whether the date input group should take full width of its container @default false */
  fullWidth?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
}
/** DateField.Input */
export interface DateFieldInputProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Visual variant of the input. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
}
/** DateField.Segment */
export interface DateFieldSegmentProps {
  /** The date segment object from the DateField.Input render prop. */
  segment?: DateSegment;
  /** Tailwind classes merged with the component styles. */
  className?: string;
}
/** DateField.InputContainer */
export interface DateFieldInputContainerProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Content to display inside the scrollable container (typically multiple DateField.Input components). */
  children?: ReactNode;
}
/** DateField.Prefix */
export interface DateFieldPrefixProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Content to display in the prefix slot. */
  children?: ReactNode;
}
/** DateField.Suffix */
export interface DateFieldSuffixProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Content to display in the suffix slot. */
  children?: ReactNode;
}
/** Date input field with labels, descriptions, and validation built on React Aria DateField. */
export declare const DateField: React.FC<DateFieldProps> & { Group: React.FC<DateFieldGroupProps>; Input: React.FC<DateFieldInputProps>; Segment: React.FC<DateFieldSegmentProps>; InputContainer: React.FC<DateFieldInputContainerProps>; Prefix: React.FC<DateFieldPrefixProps>; Suffix: React.FC<DateFieldSuffixProps>; };

/** TimeField */
export interface TimeFieldProps {
  /** Child components (Label, TimeField.Group, etc.) or render function. */
  children?: React.ReactNode | (values: TimeFieldRenderProps) => React.ReactNode;
  /** CSS classes for styling, supports render props. */
  className?: string | (values: TimeFieldRenderProps) => string;
  /** Inline styles, supports render props. */
  style?: React.CSSProperties | (values: TimeFieldRenderProps) => React.CSSProperties;
  /** Whether the time field should take full width of its container @default false */
  fullWidth?: boolean;
  /** The element's unique identifier. */
  id?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TimeFieldRenderProps>;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Current value (controlled). Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  value?: TimeValue | null;
  /** Default value (uncontrolled). Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  defaultValue?: TimeValue | null;
  /** Handler called when the value changes. */
  onChange?: (value: TimeValue | null) => void;
  /** Placeholder time that influences the format of the placeholder. Defaults to 12:00 AM or 00:00 depending on the hour cycle. */
  placeholderValue?: TimeValue | null;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether user input is required before form submission. @default false */
  isRequired?: boolean;
  /** Whether the value is invalid. */
  isInvalid?: boolean;
  /** The minimum allowed time that a user may select. Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  minValue?: TimeValue | null;
  /** The maximum allowed time that a user may select. Uses [@internationalized/date](https://react-aria.adobe.com/internationalized/date/) types. */
  maxValue?: TimeValue | null;
  /** Custom validation function. */
  validate?: (value: TimeValue) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation or ARIA attributes. @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Determines the smallest unit displayed in the time picker. @default 'minute' */
  granularity?: 'hour' | 'minute' | 'second';
  /** Whether to display time in 12 or 24 hour format. By default, determined by locale. */
  hourCycle?: 12 | 24;
  /** Whether to hide the time zone abbreviation. @default false */
  hideTimeZone?: boolean;
  /** Whether to always show leading zeros in the hour field. By default, determined by locale. */
  shouldForceLeadingZeros?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Whether the input can be selected but not changed. */
  isReadOnly?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Name of the input element, for HTML form submission. Submits as ISO 8601 string. */
  name?: string;
  /** Whether the element should receive focus on render. */
  autoFocus?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Accessibility label when no visible label is present. */
  "aria-label"?: string;
  /** ID of elements that label this field. */
  "aria-labelledby"?: string;
  /** ID of elements that describe this field. */
  "aria-describedby"?: string;
  /** ID of elements with additional details. */
  "aria-details"?: string;
}
/** TimeField.Group */
export interface TimeFieldGroupProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
}
/** TimeField.Input */
export interface TimeFieldInputProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Visual variant of the input. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
}
/** TimeField.Segment */
export interface TimeFieldSegmentProps {
  /** The date segment object from the TimeField.Input render prop. */
  segment?: DateSegment;
  /** Tailwind classes merged with the component styles. */
  className?: string;
}
/** TimeField.Prefix */
export interface TimeFieldPrefixProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Content to display in the prefix slot. */
  children?: ReactNode;
}
/** TimeField.Suffix */
export interface TimeFieldSuffixProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Content to display in the suffix slot. */
  children?: ReactNode;
}
/** Time input field with labels, descriptions, and validation built on React Aria TimeField. */
export declare const TimeField: React.FC<TimeFieldProps> & { Group: React.FC<TimeFieldGroupProps>; Input: React.FC<TimeFieldInputProps>; Segment: React.FC<TimeFieldSegmentProps>; Prefix: React.FC<TimeFieldPrefixProps>; Suffix: React.FC<TimeFieldSuffixProps>; };

/** DatePicker */
export interface DatePickerProps {
  /** Controlled selected date value. */
  value?: DateValue | null;
  /** Default selected value in uncontrolled mode. */
  defaultValue?: DateValue | null;
  /** Called when selected date changes. */
  onChange?: (value: DateValue | null) => void;
  /** Controlled popover open state. */
  isOpen?: boolean;
  /** Initial popover open state. @default false */
  defaultOpen?: boolean;
  /** Called when popover open state changes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Disables date selection and trigger interactions. @default false */
  isDisabled?: boolean;
  /** Marks the field as invalid for validation state. */
  isInvalid?: boolean;
  /** Minimum selectable date. */
  minValue?: DateValue;
  /** Maximum selectable date. */
  maxValue?: DateValue;
  /** Name used for HTML form submission. */
  name?: string;
  /** Composed content or render function. */
  children?: ReactNode | (values: DatePickerRenderProps) => ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, DatePickerRenderProps>;
}
/** Composable date picker built on React Aria DatePicker with DateField and Calendar composition. */
export declare const DatePicker: React.FC<DatePickerProps>;

/** DateRangePicker */
export interface DateRangePickerProps {
  /** Controlled selected date range value. */
  value?: { start: DateValue; end: DateValue } | null;
  /** Default selected range in uncontrolled mode. */
  defaultValue?: { start: DateValue; end: DateValue } | null;
  /** Called when selected range changes. */
  onChange?: (value: { start: DateValue; end: DateValue } | null) => void;
  /** Controlled popover open state. */
  isOpen?: boolean;
  /** Initial popover open state. @default false */
  defaultOpen?: boolean;
  /** Called when popover open state changes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Disables range selection and trigger interactions. @default false */
  isDisabled?: boolean;
  /** Marks the field as invalid for validation state. */
  isInvalid?: boolean;
  /** Minimum selectable date. */
  minValue?: DateValue;
  /** Maximum selectable date. */
  maxValue?: DateValue;
  /** Name used for the start date in HTML form submission. */
  startName?: string;
  /** Name used for the end date in HTML form submission. */
  endName?: string;
  /** Composed content or render function. */
  children?: ReactNode | (values: DateRangePickerRenderProps) => ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, DateRangePickerRenderProps>;
}
/** Composable date range picker built on React Aria DateRangePicker with DateField and RangeCalendar composition. */
export declare const DateRangePicker: React.FC<DateRangePickerProps>;

/** Calendar */
export interface CalendarProps {
  /** Whether one or many dates can be selected. @default 'single' */
  selectionMode?: 'single' | 'multiple';
  /** Controlled selected date(s). Use an array when selectionMode is multiple. */
  value?: DateValue | null or DateValue[] | null;
  /** Initial selected date(s) (uncontrolled). */
  defaultValue?: DateValue | null or DateValue[] | null;
  /** Called when selection changes. */
  onChange?: (value: DateValue | null) or (value: DateValue[] | null) => void;
  /** Controlled focused date. */
  focusedValue?: DateValue;
  /** Called when focus moves to another date. */
  onFocusChange?: (value: DateValue) => void;
  /** Earliest selectable date. @default Calendar-aware 1900-01-01 */
  minValue?: DateValue;
  /** Latest selectable date. @default Calendar-aware 2099-12-31 */
  maxValue?: DateValue;
  /** The number of weeks in a month. This overrides the default set by the locale. */
  weeksInMonth?: number;
  /** Marks dates as unavailable. */
  isDateUnavailable?: (date: DateValue) => boolean;
  /** Overrides the locale default for the first day of the week. */
  firstDayOfWeek?: 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
  /** Whether paging advances by the visible duration or one unit at a time. @default 'visible' */
  pageBehavior?: 'visible' | 'single';
  /** Aligns the visible range to the selection on initial render. @default 'center' */
  selectionAlignment?: 'start' | 'center' | 'end';
  /** Disables interaction and selection. @default false */
  isDisabled?: boolean;
  /** Keeps content readable but prevents selection changes. @default false */
  isReadOnly?: boolean;
  /** Marks the calendar as invalid for validation UI. @default false */
  isInvalid?: boolean;
  /** Visible time range. Use { months: n } for month view, { weeks: n } for week view, or { days: n } for day view. @default {months: 1} */
  visibleDuration?: {months?: number; weeks?: number; days?: number};
  /** Initial open state of internal year picker. @default false */
  defaultYearPickerOpen?: boolean;
  /** Controlled year picker open state. */
  isYearPickerOpen?: boolean;
  /** Called when year picker open state changes. */
  onYearPickerOpenChange?: (isOpen: boolean) => void;
}
/** Calendar.Cell Render Props */
export interface CalendarCellRenderPropsProps {
  /** Localized day label for the cell. */
  formattedDate?: string;
  /** Whether the date is selected. */
  isSelected?: boolean;
  /** Whether the date is unavailable. */
  isUnavailable?: boolean;
  /** Whether the cell is disabled. */
  isDisabled?: boolean;
  /** Whether the date belongs to adjacent month. */
  isOutsideMonth?: boolean;
}
/** Composable date picker with month grid, navigation, and year picker support built on React Aria Calendar. */
export declare const Calendar: React.FC<CalendarProps> & { CellRenderProps: React.FC<CalendarCellRenderPropsProps>; };

/** RangeCalendar */
export interface RangeCalendarProps {
  /** Controlled selected range. */
  value?: RangeValue<DateValue> | null;
  /** Initial selected range (uncontrolled). */
  defaultValue?: RangeValue<DateValue> | null;
  /** Called when selection changes. */
  onChange?: (value: RangeValue<DateValue>) => void;
  /** Controlled focused date. */
  focusedValue?: DateValue;
  /** Called when focus moves to another date. */
  onFocusChange?: (value: DateValue) => void;
  /** Earliest selectable date. @default Calendar-aware 1900-01-01 */
  minValue?: DateValue;
  /** Latest selectable date. @default Calendar-aware 2099-12-31 */
  maxValue?: DateValue;
  /** The number of weeks in a month. This overrides the default set by the locale. */
  weeksInMonth?: number;
  /** Marks dates as unavailable. When anchorDate is set, it is the first date the user selected in the current range gesture. */
  isDateUnavailable?: (date: DateValue, anchorDate: CalendarDate | null) => boolean;
  /** Overrides the locale default for the first day of the week. */
  firstDayOfWeek?: 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
  /** Whether paging advances by the visible duration or one unit at a time. @default 'visible' */
  pageBehavior?: 'visible' | 'single';
  /** Aligns the visible range to the selection on initial render. @default 'center' */
  selectionAlignment?: 'start' | 'center' | 'end';
  /** Allows ranges that span unavailable dates. @default false */
  allowsNonContiguousRanges?: boolean;
  /** Disables interaction and selection. @default false */
  isDisabled?: boolean;
  /** Keeps content readable but prevents selection changes. @default false */
  isReadOnly?: boolean;
  /** Marks the calendar as invalid for validation UI. @default false */
  isInvalid?: boolean;
  /** Visible time range. Use { months: n } for month view, { weeks: n } for week view, or { days: n } for day view. @default {months: 1} */
  visibleDuration?: {months?: number; weeks?: number; days?: number};
  /** Initial open state of internal year picker. @default false */
  defaultYearPickerOpen?: boolean;
  /** Controlled year picker open state. */
  isYearPickerOpen?: boolean;
  /** Called when year picker open state changes. */
  onYearPickerOpenChange?: (isOpen: boolean) => void;
}
/** RangeCalendar.Cell Render Props */
export interface RangeCalendarCellRenderPropsProps {
  /** Localized day label for the cell. */
  formattedDate?: string;
  /** Whether the date is selected. */
  isSelected?: boolean;
  /** Whether the date is the start of the selected range. */
  isSelectionStart?: boolean;
  /** Whether the date is the end of the selected range. */
  isSelectionEnd?: boolean;
  /** Whether the date is unavailable. */
  isUnavailable?: boolean;
  /** Whether the cell is disabled. */
  isDisabled?: boolean;
  /** Whether the date belongs to adjacent month. */
  isOutsideMonth?: boolean;
}
/** Composable date range picker with month grid, navigation, and year picker support built on React Aria RangeCalendar. */
export declare const RangeCalendar: React.FC<RangeCalendarProps> & { CellRenderProps: React.FC<RangeCalendarCellRenderPropsProps>; };

/** ColorSwatch */
export interface ColorSwatchProps {
  /** The color value to display (hex, rgb, hsl, etc.) */
  color?: string | Color;
  /** Accessible name for the color (overrides auto-generated description) */
  colorName?: string;
  /** Additional CSS classes */
  className?: string;
  /** Shape of the swatch @default "circle" */
  shape?: "circle" | "square";
  /** Size of the swatch @default "md" */
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  /** Inline styles or render props function with access to color */
  style?: CSSProperties | ((renderProps) => CSSProperties);
  /** Accessible label for the swatch */
  "aria-label"?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ColorSwatchRenderProps>;
}
/** A visual preview of a color value with accessibility support. */
export declare const ColorSwatch: React.FC<ColorSwatchProps>;

/** ColorSwatchPicker */
export interface ColorSwatchPickerProps {
  /** The current selected color (controlled) */
  value?: string | Color;
  /** The default selected color (uncontrolled) */
  defaultValue?: string | Color;
  /** Handler called when selection changes */
  onChange?: (value: Color) => void;
  /** Size of the swatches @default "md" */
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  /** Shape of the swatches @default "circle" */
  variant?: "circle" | "square";
  /** Layout direction @default "grid" */
  layout?: "grid" | "stack";
  /** Additional CSS classes */
  className?: string;
  /** ColorSwatchPicker.Item elements */
  children?: React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ColorSwatchPickerRenderProps>;
}
/** ColorSwatchPicker.Item */
export interface ColorSwatchPickerItemProps {
  /** The color of the swatch @default **Required** */
  color?: string | Color;
  /** Whether the item is disabled @default false */
  isDisabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** ColorSwatchPicker.Swatch element */
  children?: React.ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ColorSwatchPickerItemRenderProps>;
}
/** ColorSwatchPicker.Swatch */
export interface ColorSwatchPickerSwatchProps {
  /** Additional CSS classes */
  className?: string;
}
/** A list of color swatches that allows users to select a color from a predefined palette. */
export declare const ColorSwatchPicker: React.FC<ColorSwatchPickerProps> & { Item: React.FC<ColorSwatchPickerItemProps>; Swatch: React.FC<ColorSwatchPickerSwatchProps>; };

/** ColorArea */
export interface ColorAreaProps {
  /** The current color value (controlled) */
  value?: string | Color;
  /** The default color value (uncontrolled) */
  defaultValue?: string | Color;
  /** Handler called when the color changes while dragging */
  onChange?: (color: Color) => void;
  /** Handler called when the user stops dragging */
  onChangeEnd?: (color: Color) => void;
  /** Color channel for the horizontal axis @default "saturation" */
  xChannel?: ColorChannel;
  /** Color channel for the vertical axis @default "brightness" */
  yChannel?: ColorChannel;
  /** The color space for the channels */
  colorSpace?: ColorSpace;
  /** Whether the color area is disabled @default false */
  isDisabled?: boolean;
  /** Whether to show the dot grid overlay @default false */
  showDots?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ColorAreaRenderProps>;
}
/** ColorArea.Thumb */
export interface ColorAreaThumbProps {
  /** Additional CSS classes */
  className?: string;
  /** Inline styles or render props function */
  style?: CSSProperties | ((renderProps) => CSSProperties);
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ColorThumbRenderProps>;
}
/** A 2D color picker that allows users to select colors from a gradient area. */
export declare const ColorArea: React.FC<ColorAreaProps> & { Thumb: React.FC<ColorAreaThumbProps>; };

/** ColorSlider */
export interface ColorSliderProps {
  /** The color channel that the slider manipulates (hue, saturation, lightness, brightness, alpha, red, green, blue) */
  channel?: ColorChannel;
  /** The color space (hsl, hsb, rgb). Defaults to the color space of the value */
  colorSpace?: ColorSpace;
  /** The current color value (controlled) */
  value?: string | Color;
  /** The default color value (uncontrolled) */
  defaultValue?: string | Color;
  /** Handler called when the value changes during dragging */
  onChange?: (value: Color) => void;
  /** Handler called when dragging ends */
  onChangeEnd?: (value: Color) => void;
  /** The orientation of the slider @default "horizontal" */
  orientation?: "horizontal" | "vertical";
  /** Whether the slider is disabled */
  isDisabled?: boolean;
  /** The name of the input element for form submission */
  name?: string;
  /** Accessibility label for the slider */
  "aria-label"?: string;
  /** Additional CSS classes */
  className?: string;
  /** Slider content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ColorSliderRenderProps>;
}
/** ColorSlider.Output */
export interface ColorSliderOutputProps {
  /** Additional CSS classes */
  className?: string;
  /** Output content or render function */
  children?: ReactNode | RenderFunction;
}
/** ColorSlider.Track */
export interface ColorSliderTrackProps {
  /** Additional CSS classes */
  className?: string;
  /** Inline styles or render function */
  style?: CSSProperties | RenderFunction;
  /** Track content or render function */
  children?: ReactNode | RenderFunction;
}
/** ColorSlider.Thumb */
export interface ColorSliderThumbProps {
  /** Additional CSS classes */
  className?: string;
  /** Inline styles or render function */
  style?: CSSProperties | RenderFunction;
  /** Thumb content or render function */
  children?: ReactNode | RenderFunction;
}
/** A color slider allows users to adjust an individual channel of a color value. */
export declare const ColorSlider: React.FC<ColorSliderProps> & { Output: React.FC<ColorSliderOutputProps>; Track: React.FC<ColorSliderTrackProps>; Thumb: React.FC<ColorSliderThumbProps>; };

/** ColorField */
export interface ColorFieldProps {
  /** Child components (Label, ColorField.Group, etc.) or render function. */
  children?: React.ReactNode | (values: ColorFieldRenderProps) => React.ReactNode;
  /** CSS classes for styling, supports render props. */
  className?: string | (values: ColorFieldRenderProps) => string;
  /** Inline styles, supports render props. */
  style?: React.CSSProperties | (values: ColorFieldRenderProps) => React.CSSProperties;
  /** Whether the color field should take full width of its container @default false */
  fullWidth?: boolean;
  /** The element's unique identifier. */
  id?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, ColorFieldRenderProps>;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Current value (controlled). */
  value?: Color | null;
  /** Default value (uncontrolled). */
  defaultValue?: Color | null;
  /** Handler called when the value changes. */
  onChange?: (color: Color | null) => void;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** The color space that the color field operates in when channel is provided. */
  colorSpace?: ColorSpace;
  /** The color channel to edit. If not provided, edits hex value. */
  channel?: ColorChannel;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether user input is required before form submission. @default false */
  isRequired?: boolean;
  /** Whether the value is invalid. */
  isInvalid?: boolean;
  /** Custom validation function. */
  validate?: (value: Color) => ValidationError | true | null | undefined;
  /** Whether to use native HTML form validation or ARIA attributes. @default 'native' */
  validationBehavior?: 'native' | 'aria';
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Whether the input is disabled. */
  isDisabled?: boolean;
  /** Whether the input can be selected but not changed. */
  isReadOnly?: boolean;
  /** Whether to disable changing the value with scroll. */
  isWheelDisabled?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Name of the input element, for HTML form submission. */
  name?: string;
  /** Whether the element should receive focus on render. */
  autoFocus?: boolean;
  /** Description @default Default */
  Prop?: Type;
  /** ------------- @default --------- */
  "------"?: ------;
  /** Accessibility label when no visible label is present. */
  "aria-label"?: string;
  /** ID of elements that label this field. */
  "aria-labelledby"?: string;
  /** ID of elements that describe this field. */
  "aria-describedby"?: string;
  /** ID of elements with additional details. */
  "aria-details"?: string;
}
/** ColorField.Group */
export interface ColorFieldGroupProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Whether the color input group should take full width of its container @default false */
  fullWidth?: boolean;
  /** Visual variant of the component. primary is the default style with shadow. secondary is a lower emphasis variant without shadow, suitable for use in surfaces. @default "primary" */
  variant?: "primary" | "secondary";
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, GroupRenderProps>;
}
/** ColorField.Input */
export interface ColorFieldInputProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Placeholder text shown when empty. */
  placeholder?: string;
}
/** ColorField.Prefix */
export interface ColorFieldPrefixProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Content to display in the prefix slot. */
  children?: ReactNode;
}
/** ColorField.Suffix */
export interface ColorFieldSuffixProps {
  /** Tailwind classes merged with the component styles. */
  className?: string;
  /** Content to display in the suffix slot. */
  children?: ReactNode;
}
/** Color input field with labels, descriptions, and validation built on React Aria ColorField. */
export declare const ColorField: React.FC<ColorFieldProps> & { Group: React.FC<ColorFieldGroupProps>; Input: React.FC<ColorFieldInputProps>; Prefix: React.FC<ColorFieldPrefixProps>; Suffix: React.FC<ColorFieldSuffixProps>; };

/** ColorPicker */
export interface ColorPickerProps {
  /** The current color value (controlled) */
  value?: string | Color;
  /** The default color value (uncontrolled) */
  defaultValue?: string | Color;
  /** Handler called when the color changes */
  onChange?: (color: Color) => void;
  /** Content of the color picker (Trigger, Popover, etc.) */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}
/** ColorPicker.Trigger */
export interface ColorPickerTriggerProps {
  /** Trigger content or render prop */
  children?: React.ReactNode | ((renderProps) => React.ReactNode);
  /** Additional CSS classes */
  className?: string;
}
/** ColorPicker.Popover */
export interface ColorPickerPopoverProps {
  /** Placement of the popover @default "bottom left" */
  placement?: Placement;
  /** Popover content */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}
/** A composable color picker that synchronizes color value between multiple color components. */
export declare const ColorPicker: React.FC<ColorPickerProps> & { Trigger: React.FC<ColorPickerTriggerProps>; Popover: React.FC<ColorPickerPopoverProps>; };

/** Modal */
export interface ModalProps {
  /** Trigger and container elements */
  children?: ReactNode;
}
/** Modal.Trigger */
export interface ModalTriggerProps {
  /** Custom trigger content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Modal.Backdrop */
export interface ModalBackdropProps {
  /** Backdrop overlay style @default "opaque" */
  variant?: "opaque" | "blur" | "transparent";
  /** Close on backdrop click @default true */
  isDismissable?: boolean;
  /** Disable ESC key to close @default false */
  isKeyboardDismissDisabled?: boolean;
  /** Controlled open state */
  isOpen?: boolean;
  /** Open state change handler */
  onOpenChange?: (isOpen: boolean) => void;
  /** Backdrop CSS classes */
  className?: string | (values) => string;
  /** Custom portal container */
  UNSTABLE_portalContainer?: HTMLElement;
}
/** Modal.Container */
export interface ModalContainerProps {
  /** Modal position on screen @default "auto" */
  placement?: "auto" | "center" | "top" | "bottom";
  /** Scroll behavior @default "inside" */
  scroll?: "inside" | "outside";
  /** Modal size variant @default "md" */
  size?: "xs" | "sm" | "md" | "lg" | "cover" | "full";
  /** Container CSS classes */
  className?: string | (values) => string;
}
/** Modal.Dialog */
export interface ModalDialogProps {
  /** Content or render function */
  children?: ReactNode | ({close}) => ReactNode;
  /** CSS classes */
  className?: string | (values) => string;
  /** ARIA role @default "dialog" */
  role?: string;
  /** Accessibility label */
  "aria-label"?: string;
  /** ID of label element */
  "aria-labelledby"?: string;
  /** ID of description element */
  "aria-describedby"?: string;
}
/** Modal.Header */
export interface ModalHeaderProps {
  /** Header content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Modal.Body */
export interface ModalBodyProps {
  /** Body content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Modal.Footer */
export interface ModalFooterProps {
  /** Footer content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Modal.CloseTrigger */
export interface ModalCloseTriggerProps {
  /** Custom close button */
  children?: ReactNode;
  /** CSS classes */
  className?: string | (values) => string;
}
/** Dialog overlay for focused user interactions and important content. */
export declare const Modal: React.FC<ModalProps> & { Trigger: React.FC<ModalTriggerProps>; Backdrop: React.FC<ModalBackdropProps>; Container: React.FC<ModalContainerProps>; Dialog: React.FC<ModalDialogProps>; Header: React.FC<ModalHeaderProps>; Body: React.FC<ModalBodyProps>; Footer: React.FC<ModalFooterProps>; CloseTrigger: React.FC<ModalCloseTriggerProps>; };

/** AlertDialog */
export interface AlertDialogProps {
  /** Trigger and container elements */
  children?: ReactNode;
}
/** AlertDialog.Trigger */
export interface AlertDialogTriggerProps {
  /** Custom trigger content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** AlertDialog.Backdrop */
export interface AlertDialogBackdropProps {
  /** Backdrop overlay style @default "opaque" */
  variant?: "opaque" | "blur" | "transparent";
  /** Close on backdrop click @default false */
  isDismissable?: boolean;
  /** Disable ESC key to close @default true */
  isKeyboardDismissDisabled?: boolean;
  /** Controlled open state */
  isOpen?: boolean;
  /** Open state change handler */
  onOpenChange?: (isOpen: boolean) => void;
  /** Backdrop CSS classes */
  className?: string | (values) => string;
  /** Custom portal container */
  UNSTABLE_portalContainer?: HTMLElement;
}
/** AlertDialog.Container */
export interface AlertDialogContainerProps {
  /** Dialog position on screen @default "auto" */
  placement?: "auto" | "center" | "top" | "bottom";
  /** Alert Dialog size variant @default "md" */
  size?: "xs" | "sm" | "md" | "lg" | "cover";
  /** Container CSS classes */
  className?: string | (values) => string;
}
/** AlertDialog.Dialog */
export interface AlertDialogDialogProps {
  /** Content or render function */
  children?: ReactNode | ({close}) => ReactNode;
  /** CSS classes */
  className?: string;
  /** ARIA role @default "alertdialog" */
  role?: string;
  /** Accessibility label */
  "aria-label"?: string;
  /** ID of label element */
  "aria-labelledby"?: string;
  /** ID of description element */
  "aria-describedby"?: string;
}
/** AlertDialog.Header */
export interface AlertDialogHeaderProps {
  /** Header content (typically Icon and Heading) */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** AlertDialog.Heading */
export interface AlertDialogHeadingProps {
  /** Heading text */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** AlertDialog.Body */
export interface AlertDialogBodyProps {
  /** Body content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** AlertDialog.Footer */
export interface AlertDialogFooterProps {
  /** Footer content (typically action buttons) */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** AlertDialog.Icon */
export interface AlertDialogIconProps {
  /** Custom icon element */
  children?: ReactNode;
  /** Status color variant @default "danger" */
  status?: "default" | "accent" | "success" | "warning" | "danger";
  /** CSS classes */
  className?: string;
}
/** AlertDialog.CloseTrigger */
export interface AlertDialogCloseTriggerProps {
  /** Custom close button */
  children?: ReactNode;
  /** CSS classes */
  className?: string | (values) => string;
}
/** Modal dialog for critical confirmations requiring user attention and explicit action. */
export declare const AlertDialog: React.FC<AlertDialogProps> & { Trigger: React.FC<AlertDialogTriggerProps>; Backdrop: React.FC<AlertDialogBackdropProps>; Container: React.FC<AlertDialogContainerProps>; Dialog: React.FC<AlertDialogDialogProps>; Header: React.FC<AlertDialogHeaderProps>; Heading: React.FC<AlertDialogHeadingProps>; Body: React.FC<AlertDialogBodyProps>; Footer: React.FC<AlertDialogFooterProps>; Icon: React.FC<AlertDialogIconProps>; CloseTrigger: React.FC<AlertDialogCloseTriggerProps>; };

/** Drawer */
export interface DrawerProps {
  /** Trigger and backdrop elements */
  children?: ReactNode;
  /** Controlled overlay state */
  state?: UseOverlayStateReturn;
}
/** Drawer.Trigger */
export interface DrawerTriggerProps {
  /** Custom trigger content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Drawer.Backdrop */
export interface DrawerBackdropProps {
  /** Backdrop overlay style @default "opaque" */
  variant?: "opaque" | "blur" | "transparent";
  /** Close on backdrop click @default true */
  isDismissable?: boolean;
  /** Disable ESC key to close @default false */
  isKeyboardDismissDisabled?: boolean;
  /** Controlled open state */
  isOpen?: boolean;
  /** Open state change handler */
  onOpenChange?: (isOpen: boolean) => void;
  /** Backdrop CSS classes */
  className?: string | (values) => string;
}
/** Drawer.Content */
export interface DrawerContentProps {
  /** Edge the drawer slides from @default "bottom" */
  placement?: "top" | "bottom" | "left" | "right";
  /** Content CSS classes */
  className?: string | (values) => string;
}
/** Drawer.Dialog */
export interface DrawerDialogProps {
  /** Dialog content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
  /** ARIA role @default "dialog" */
  role?: string;
  /** Accessibility label */
  "aria-label"?: string;
  /** ID of label element */
  "aria-labelledby"?: string;
}
/** Drawer.Header */
export interface DrawerHeaderProps {
  /** Header content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Drawer.Heading */
export interface DrawerHeadingProps {
  /** Title text */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Drawer.Body */
export interface DrawerBodyProps {
  /** Body content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Drawer.Footer */
export interface DrawerFooterProps {
  /** Footer content */
  children?: ReactNode;
  /** CSS classes */
  className?: string;
}
/** Drawer.Handle */
export interface DrawerHandleProps {
  /** CSS classes */
  className?: string;
}
/** Drawer.CloseTrigger */
export interface DrawerCloseTriggerProps {
  /** Custom close button */
  children?: ReactNode;
  /** CSS classes */
  className?: string | (values) => string;
}
/** Slide-out panel for supplementary content and actions. */
export declare const Drawer: React.FC<DrawerProps> & { Trigger: React.FC<DrawerTriggerProps>; Backdrop: React.FC<DrawerBackdropProps>; Content: React.FC<DrawerContentProps>; Dialog: React.FC<DrawerDialogProps>; Header: React.FC<DrawerHeaderProps>; Heading: React.FC<DrawerHeadingProps>; Body: React.FC<DrawerBodyProps>; Footer: React.FC<DrawerFooterProps>; Handle: React.FC<DrawerHandleProps>; CloseTrigger: React.FC<DrawerCloseTriggerProps>; };

/** Popover */
export interface PopoverProps {
  /** Trigger and content elements */
  children?: React.ReactNode;
  /** Controls popover visibility (controlled) */
  isOpen?: boolean;
  /** Initial open state (uncontrolled) @default false */
  defaultOpen?: boolean;
  /** Called when open state changes */
  onOpenChange?: (isOpen: boolean) => void;
}
/** Popover.Content */
export interface PopoverContentProps {
  /** Content to display in the popover */
  children?: React.ReactNode;
  /** Placement of the popover @default "bottom" */
  placement?: "top" | "bottom" | "left" | "right" (and variants);
  /** Distance from the trigger element @default 8 */
  offset?: number;
  /** Whether popover can change orientation to fit @default true */
  shouldFlip?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, PopoverRenderProps>;
}
/** Popover.Dialog */
export interface PopoverDialogProps {
  /** Dialog content */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}
/** Popover.Trigger */
export interface PopoverTriggerProps {
  /** Element that triggers the popover */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}
/** Popover.Arrow */
export interface PopoverArrowProps {
  /** Custom arrow element */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, OverlayArrowRenderProps>;
}
/** Displays rich content in a portal triggered by a button or any custom element. */
export declare const Popover: React.FC<PopoverProps> & { Content: React.FC<PopoverContentProps>; Dialog: React.FC<PopoverDialogProps>; Trigger: React.FC<PopoverTriggerProps>; Arrow: React.FC<PopoverArrowProps>; };

/** Tooltip */
export interface TooltipProps {
  /** Trigger element and content */
  children?: React.ReactNode;
  /** Delay in milliseconds before showing tooltip; configured globally with --tooltip-delay @default 1500 or CSS variable */
  delay?: number;
  /** Delay in milliseconds before hiding tooltip; configured globally with --tooltip-close-delay @default 500 or CSS variable */
  closeDelay?: number;
  /** How the tooltip is triggered @default "hover" */
  trigger?: "hover" | "focus";
  /** Whether the tooltip is disabled @default false */
  isDisabled?: boolean;
  /** Whether to skip the enter and exit animations when moving quickly from one tooltip to another @default false */
  shouldSkipAnimation?: boolean;
}
/** Tooltip.Content */
export interface TooltipContentProps {
  /** Content to display in the tooltip */
  children?: React.ReactNode;
  /** Whether to show the arrow indicator @default false */
  showArrow?: boolean;
  /** Distance from the trigger element @default 3 (7 with arrow) */
  offset?: number;
  /** Placement of the tooltip @default "top" */
  placement?: "top" | "bottom" | "left" | "right" (and variants);
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TooltipRenderProps>;
}
/** Tooltip.Trigger */
export interface TooltipTriggerProps {
  /** Element that triggers the tooltip */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}
/** Tooltip.Arrow */
export interface TooltipArrowProps {
  /** Custom arrow element */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, OverlayArrowRenderProps>;
}
/** Displays informative text when users hover over or focus on an element. */
export declare const Tooltip: React.FC<TooltipProps> & { Content: React.FC<TooltipContentProps>; Trigger: React.FC<TooltipTriggerProps>; Arrow: React.FC<TooltipArrowProps>; };

/** Dropdown */
export interface DropdownProps {
  /** Sets the open state of the menu (controlled) */
  isOpen?: boolean;
  /** Sets the default open state of the menu (uncontrolled) */
  defaultOpen?: boolean;
  /** Handler called when the open state changes */
  onOpenChange?: (isOpen: boolean) => void;
  /** The type of interaction that triggers the menu @default "press" */
  trigger?: "press" | "longPress";
  /** Additional CSS classes */
  className?: string;
  /** Dropdown content */
  children?: ReactNode;
}
/** Dropdown.Trigger */
export interface DropdownTriggerProps {
  /** Additional CSS classes */
  className?: string;
  /** Trigger content or render function */
  children?: ReactNode | RenderFunction;
}
/** Dropdown.Popover */
export interface DropdownPopoverProps {
  /** Placement of the popover relative to the trigger @default "bottom" */
  placement?: "bottom" | "bottom left" | "bottom right" | "bottom start" | "bottom end" | "top" | "top left" | "top right" | "top start" | "top end" | "left" | "left top" | "left bottom" | "start" | "start top" | "start bottom" | "right" | "right top" | "right bottom" | "end" | "end top" | "end bottom";
  /** Additional CSS classes */
  className?: string;
  /** Content children */
  children?: ReactNode;
}
/** Dropdown.Menu */
export interface DropdownMenuProps {
  /** Whether single or multiple selection is enabled @default "none" */
  selectionMode?: "single" | "multiple" | "none";
  /** The currently selected keys (controlled) */
  selectedKeys?: Iterable<Key>;
  /** The initial selected keys (uncontrolled) */
  defaultSelectedKeys?: Iterable<Key>;
  /** Handler called when the selection changes */
  onSelectionChange?: (keys: Selection) => void;
  /** Keys of disabled items */
  disabledKeys?: Iterable<Key>;
  /** Handler called when an item is activated */
  onAction?: (key: Key) => void;
  /** Additional CSS classes */
  className?: string;
  /** Menu content */
  children?: ReactNode;
}
/** Dropdown.Section */
export interface DropdownSectionProps {
  /** Selection mode for items within this section */
  selectionMode?: "single" | "multiple";
  /** The currently selected keys (controlled) */
  selectedKeys?: Iterable<Key>;
  /** The initial selected keys (uncontrolled) */
  defaultSelectedKeys?: Iterable<Key>;
  /** Handler called when the selection changes */
  onSelectionChange?: (keys: Selection) => void;
  /** Keys of disabled items */
  disabledKeys?: Iterable<Key>;
  /** Additional CSS classes */
  className?: string;
  /** Section content */
  children?: ReactNode;
}
/** Dropdown.Item */
export interface DropdownItemProps {
  /** Unique identifier for the item */
  id?: Key;
  /** Text content of the item for typeahead */
  textValue?: string;
  /** Visual variant of the item @default "default" */
  variant?: "default" | "danger";
  /** Additional CSS classes */
  className?: string;
  /** Item content or render function */
  children?: ReactNode | RenderFunction;
}
/** Dropdown.ItemIndicator */
export interface DropdownItemIndicatorProps {
  /** Type of indicator to display @default "checkmark" */
  type?: "checkmark" | "dot";
  /** Additional CSS classes */
  className?: string;
  /** Custom indicator content or render function */
  children?: ReactNode | RenderFunction;
  /** @default Description */
  Prop?: Type;
  /** @default ------------- */
  "------"?: ------;
  /** @default Whether the item is selected */
  isSelected?: boolean;
  /** @default Whether the item is in an indeterminate state */
  isIndeterminate?: boolean;
}
/** Dropdown.SubmenuIndicator */
export interface DropdownSubmenuIndicatorProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom indicator content */
  children?: ReactNode;
}
/** Dropdown.SubmenuTrigger */
export interface DropdownSubmenuTriggerProps {
  /** Additional CSS classes */
  className?: string;
  /** Submenu trigger content */
  children?: ReactNode;
}
/** A dropdown displays a list of actions or options that a user can choose. */
export declare const Dropdown: React.FC<DropdownProps> & { Trigger: React.FC<DropdownTriggerProps>; Popover: React.FC<DropdownPopoverProps>; Menu: React.FC<DropdownMenuProps>; Section: React.FC<DropdownSectionProps>; Item: React.FC<DropdownItemProps>; ItemIndicator: React.FC<DropdownItemIndicatorProps>; SubmenuIndicator: React.FC<DropdownSubmenuIndicatorProps>; SubmenuTrigger: React.FC<DropdownSubmenuTriggerProps>; };

/** Tabs */
export interface TabsProps {
  /** Visual style variant. Primary uses a filled indicator, secondary uses an underline indicator @default "primary" */
  variant?: "primary" | "secondary";
  /** Tab layout orientation @default "horizontal" */
  orientation?: "horizontal" | "vertical";
  /** Alignment of the content inside each tab @default "center" */
  align?: "start" | "center" | "end";
  /** Controlled selected tab key */
  selectedKey?: string;
  /** Default selected tab key */
  defaultSelectedKey?: string;
  /** Selection change handler */
  onSelectionChange?: (key: Key) => void;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TabsRenderProps>;
}
/** Tabs.List */
export interface TabsListProps {
  /** Accessibility label for tab list */
  "aria-label"?: string;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TabListRenderProps>;
}
/** Tabs.Tab */
export interface TabsTabProps {
  /** Unique tab identifier */
  id?: string;
  /** Whether tab is disabled @default false */
  isDisabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TabRenderProps>;
}
/** Tabs.Separator */
export interface TabsSeparatorProps {
  /** Additional CSS classes */
  className?: string;
}
/** Tabs.Panel */
export interface TabsPanelProps {
  /** Panel identifier matching tab id */
  id?: string;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TabPanelRenderProps>;
}
/** Tabs organize content into multiple sections and allow users to navigate between them. */
export declare const Tabs: React.FC<TabsProps> & { List: React.FC<TabsListProps>; Tab: React.FC<TabsTabProps>; Separator: React.FC<TabsSeparatorProps>; Panel: React.FC<TabsPanelProps>; };

/** Breadcrumbs */
export interface BreadcrumbsProps {
  /** Custom separator between breadcrumb items @default chevron-right icon */
  separator?: ReactNode;
  /** Whether all breadcrumb links are disabled @default false */
  isDisabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** The breadcrumb items */
  children?: ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Breadcrumbs.Item */
export interface BreadcrumbsItemProps {
  /** The URL to link to (omit for current page) */
  href?: string;
  /** Additional CSS classes */
  className?: string;
  /** Item content or render function */
  children?: ReactNode | RenderFunction;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, BreadcrumbRenderProps>;
}
/** Navigation breadcrumbs showing the current page's location within a hierarchy. */
export declare const Breadcrumbs: React.FC<BreadcrumbsProps> & { Item: React.FC<BreadcrumbsItemProps>; };

/** Pagination */
export interface PaginationProps {
  /** Size of the pagination items @default "md" */
  size?: "sm" | "md" | "lg";
  /** Additional CSS classes */
  className?: string;
  /** Pagination parts (Summary, Content) */
  children?: ReactNode;
}
/** Pagination.Summary */
export interface PaginationSummaryProps {
  /** Additional CSS classes */
  className?: string;
  /** Summary content (e.g., "Showing 1-10 of 120") */
  children?: ReactNode;
}
/** Pagination.Content */
export interface PaginationContentProps {
  /** Additional CSS classes */
  className?: string;
  /** Pagination items */
  children?: ReactNode;
}
/** Pagination.Item */
export interface PaginationItemProps {
  /** Additional CSS classes */
  className?: string;
  /** Item content (Link, Previous, Next, or Ellipsis) */
  children?: ReactNode;
}
/** Pagination.Link */
export interface PaginationLinkProps {
  /** Whether this is the current page @default false */
  isActive?: boolean;
  /** Whether the link is disabled @default false */
  isDisabled?: boolean;
  /** Press handler (from React Aria) */
  onPress?: (e: PressEvent) => void;
  /** Additional CSS classes */
  className?: string;
  /** Page number content */
  children?: ReactNode;
}
/** Pagination.Previous / Pagination.Next */
export interface PaginationPreviousProps {
  /** Whether the button is disabled @default false */
  isDisabled?: boolean;
  /** Press handler (from React Aria) */
  onPress?: (e: PressEvent) => void;
  /** Additional CSS classes */
  className?: string;
  /** Button content (compose with PreviousIcon/NextIcon) */
  children?: ReactNode;
}
/** Pagination.PreviousIcon / Pagination.NextIcon */
export interface PaginationPreviousIconProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom icon to replace the default chevron @default Default chevron SVG */
  children?: ReactNode;
}
/** Pagination.Ellipsis */
export interface PaginationEllipsisProps {
  /** Additional CSS classes */
  className?: string;
}
/** Page navigation with composable page links, previous/next buttons, and ellipsis indicators. */
export declare const Pagination: React.FC<PaginationProps> & { Summary: React.FC<PaginationSummaryProps>; Content: React.FC<PaginationContentProps>; Item: React.FC<PaginationItemProps>; Link: React.FC<PaginationLinkProps>; Previous: React.FC<PaginationPreviousProps>; PreviousIcon: React.FC<PaginationPreviousIconProps>; Ellipsis: React.FC<PaginationEllipsisProps>; };

/** Link */
export interface LinkProps {
  /** Destination URL for the anchor */
  href?: string;
  /** Controls where to open the linked document @default "_self" */
  target?: string;
  /** Relationship between the current and linked documents */
  rel?: string;
  /** Prompts file download instead of navigation */
  download?: boolean | string;
  /** Disables pointer and keyboard interaction @default false */
  isDisabled?: boolean;
  /** Custom classes merged with the default styles */
  className?: string;
  /** Content rendered inside the link */
  children?: React.ReactNode;
  /** Fired when the link is activated */
  onPress?: (e: PressEvent) => void;
  /** Whether the element should receive focus on render */
  autoFocus?: boolean;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, LinkRenderProps>;
}
/** Link.Icon */
export interface LinkIconProps {
  /** Custom icon element; defaults to the built-in arrow icon when omitted */
  children?: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
}
/** A styled anchor component for navigation with built-in icon support. */
export declare const Link: React.FC<LinkProps> & { Icon: React.FC<LinkIconProps>; };

/** Accordion */
export interface AccordionProps {
  /** Whether multiple items can be expanded at once @default false */
  allowsMultipleExpanded?: boolean;
  /** The initial expanded keys */
  defaultExpandedKeys?: Iterable<Key>;
  /** The controlled expanded keys */
  expandedKeys?: Iterable<Key>;
  /** Handler called when expanded keys change */
  onExpandedChange?: (keys: Set<Key>) => void;
  /** Whether the entire accordion is disabled @default false */
  isDisabled?: boolean;
  /** The visual variant of the accordion @default "default" */
  variant?: "default" | "surface";
  /** Hide separator lines between accordion items @default false */
  hideSeparator?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** The accordion items */
  children?: ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, AccordionRenderProps>;
}
/** Accordion.Item */
export interface AccordionItemProps {
  /** Unique identifier for the item */
  id?: Key;
  /** Whether this item is disabled @default false */
  isDisabled?: boolean;
  /** Whether item is initially expanded @default false */
  defaultExpanded?: boolean;
  /** Controlled expanded state */
  isExpanded?: boolean;
  /** Handler for expanded state changes */
  onExpandedChange?: (isExpanded: boolean) => void;
  /** Additional CSS classes */
  className?: string;
  /** The item content */
  children?: ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, AccordionItemRenderProps>;
}
/** Accordion.Trigger */
export interface AccordionTriggerProps {
  /** Additional CSS classes */
  className?: string;
  /** Trigger content or render function */
  children?: ReactNode | RenderFunction;
  /** Additional press handler */
  onPress?: () => void;
  /** Whether trigger is disabled */
  isDisabled?: boolean;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, TriggerRenderProps>;
}
/** Accordion.Panel */
export interface AccordionPanelProps {
  /** Additional CSS classes */
  className?: string;
  /** Panel content */
  children?: ReactNode;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, AccordionPanelRenderProps>;
}
/** Accordion.Indicator */
export interface AccordionIndicatorProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom indicator icon */
  children?: ReactNode;
}
/** Accordion.Body */
export interface AccordionBodyProps {
  /** Additional CSS classes */
  className?: string;
  /** Body content */
  children?: ReactNode;
}
/** A collapsible content panel for organizing information in a compact space. */
export declare const Accordion: React.FC<AccordionProps> & { Item: React.FC<AccordionItemProps>; Trigger: React.FC<AccordionTriggerProps>; Panel: React.FC<AccordionPanelProps>; Indicator: React.FC<AccordionIndicatorProps>; Body: React.FC<AccordionBodyProps>; };

/** Disclosure */
export interface DisclosureProps {
  /** Controls the expanded state @default false */
  isExpanded?: boolean;
  /** Callback when expanded state changes */
  onExpandedChange?: (isExpanded: boolean) => void;
  /** Whether the disclosure is disabled @default false */
  isDisabled?: boolean;
  /** Content to render */
  children?: ReactNode | RenderFunction;
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, DisclosureRenderProps>;
}
/** A disclosure is a collapsible section with a header containing a heading and a trigger button, and a panel that wraps the content. */
export declare const Disclosure: React.FC<DisclosureProps>;

/** DisclosureGroup */
export interface DisclosureGroupProps {
  /** The currently expanded items (controlled) */
  expandedKeys?: Set<Key>;
  /** The initially expanded items (uncontrolled) */
  defaultExpandedKeys?: Iterable<Key>;
  /** Handler called when expanded items change */
  onExpandedChange?: (keys: Set<Key>) => void;
  /** Whether multiple items can be expanded simultaneously @default false */
  allowsMultipleExpanded?: boolean;
  /** Whether all disclosures in the group are disabled @default false */
  isDisabled?: boolean;
  /** Disclosure items to render */
  children?: ReactNode | RenderFunction;
  /** Additional CSS classes */
  className?: string;
}
/** Container that manages multiple Disclosure items with coordinated expanded states. */
export declare const DisclosureGroup: React.FC<DisclosureGroupProps>;

/** Card */
export interface CardProps {
  /** Semantic variant indicating prominence level @default "default" */
  variant?: "transparent" | "default" | "secondary" | "tertiary";
  /** Additional CSS classes */
  className?: string;
  /** Card content */
  children?: React.ReactNode;
}
/** Card.Header */
export interface CardHeaderProps {
  /** Additional CSS classes */
  className?: string;
  /** Header content */
  children?: React.ReactNode;
}
/** Card.Title */
export interface CardTitleProps {
  /** Additional CSS classes */
  className?: string;
  /** Title content (renders as h3) */
  children?: React.ReactNode;
}
/** Card.Description */
export interface CardDescriptionProps {
  /** Additional CSS classes */
  className?: string;
  /** Description content (renders as p) */
  children?: React.ReactNode;
}
/** Card.Content */
export interface CardContentProps {
  /** Additional CSS classes */
  className?: string;
  /** Main content */
  children?: React.ReactNode;
}
/** Card.Footer */
export interface CardFooterProps {
  /** Additional CSS classes */
  className?: string;
  /** Footer content */
  children?: React.ReactNode;
}
/** Flexible container component for grouping related content and actions. */
export declare const Card: React.FC<CardProps> & { Header: React.FC<CardHeaderProps>; Title: React.FC<CardTitleProps>; Description: React.FC<CardDescriptionProps>; Content: React.FC<CardContentProps>; Footer: React.FC<CardFooterProps>; };

/** Surface */
export interface SurfaceProps {
  /** The visual variant of the surface @default "default" */
  variant?: "transparent" | "default" | "secondary" | "tertiary";
  /** Additional CSS classes */
  className?: string;
  /** The surface content */
  children?: ReactNode;
}
/** Container component that provides surface-level styling and context for child components. */
export declare const Surface: React.FC<SurfaceProps>;

/** Separator */
export interface SeparatorProps {
  /** Hides a purely visual divider from assistive technology and removes separator semantics @default false */
  isDecorative?: boolean;
  /** The orientation of the separator @default 'horizontal' */
  orientation?: 'horizontal' | 'vertical';
  /** The visual variant of the separator @default 'default' */
  variant?: 'default' | 'secondary' | 'tertiary';
  /** Additional CSS classes */
  className?: string;
  /** Overrides the default DOM element with a custom render function. */
  render?: DOMRenderFunction<keyof React.JSX.IntrinsicElements, undefined>;
}
/** Visually divide content sections. */
export declare const Separator: React.FC<SeparatorProps>;

/** ScrollShadow */
export interface ScrollShadowProps {
  /** The scroll direction @default "vertical" */
  orientation?: "vertical" | "horizontal";
  /** The visual shadow effect style @default "fade" */
  variant?: "fade";
  /** The shadow gradient size in pixels @default 40 */
  size?: number;
  /** The scroll offset before showing shadows (in pixels) @default 0 */
  offset?: number;
  /** Whether to hide the native scrollbar @default false */
  hideScrollBar?: boolean;
  /** Whether scroll shadow detection is enabled @default true */
  isEnabled?: boolean;
  /** Controlled shadow visibility state @default "auto" */
  visibility?: "auto" | "both" | "top" | "bottom" | "left" | "right" | "none";
  /** Callback invoked when shadow visibility changes */
  onVisibilityChange?: (visibility: ScrollShadowVisibility) => void;
  /** Additional CSS classes to apply to the root element */
  className?: string;
  /** The scrollable content */
  children?: ReactNode;
}
/** Apply visual shadows to indicate scrollable content overflow with automatic detection of scroll position. */
export declare const ScrollShadow: React.FC<ScrollShadowProps>;

/** Typography */
export interface TypographyProps {
  /** Semantic typography style. @default 'body' */
  type?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'body' | 'body-sm' | 'body-xs' | 'code';
  /** Text alignment. @default 'start' */
  align?: 'start' | 'center' | 'end' | 'justify';
  /** Text color. @default 'default' */
  color?: 'default' | 'muted';
  /** Font weight override. */
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  /** Truncates the text to one line with ellipsis. */
  truncate?: boolean;
  /** Custom render function from React Aria. */
  render?: DOMRenderFunction;
  /** Text content. */
  children?: ReactNode;
}
/** A semantic typography primitive for headings, body copy, and inline code built on React Aria Components Text. */
export declare const Typography: React.FC<TypographyProps>;

/** Kbd */
export interface KbdProps {
  /** Content of the key */
  children?: React.ReactNode;
  /** default @default "light" */
  variant?: "default";
  /** Custom CSS classes */
  className?: string;
}
/** Kbd.Abbr */
export interface KbdAbbrProps {
  /** Title attribute for accessibility (e.g., "Command" for ⌘) */
  title?: string;
  /** The symbol or text to display (e.g., ⌘, ⌥, ⇧) */
  children?: React.ReactNode;
  /** Custom CSS classes */
  className?: string;
}
/** Kbd.Key */
export interface KbdKeyProps {
  /** Text content of the key */
  children?: React.ReactNode;
  /** Custom CSS classes */
  className?: string;
}
/** Display keyboard shortcuts and key combinations. */
export declare const Kbd: React.FC<KbdProps> & { Abbr: React.FC<KbdAbbrProps>; Key: React.FC<KbdKeyProps>; };

/** Table */
export interface TableProps {
  /** Visual variant. Primary has a gray background container; secondary is flat with transparent rows. @default "primary" */
  variant?: "primary" | "secondary";
  /** Additional CSS classes for the root container */
  className?: string;
  /** Table content (ScrollContainer, Footer, etc.) */
  children?: React.ReactNode;
}
/** Table.ScrollContainer */
export interface TableScrollContainerProps {
  /** Additional CSS classes */
  className?: string;
  /** Table.Content element */
  children?: React.ReactNode;
}
/** Table.Content */
export interface TableContentProps {
  /** Accessible label for the table */
  "aria-label"?: string;
  /** Selection behavior @default "none" */
  selectionMode?: "none" | "single" | "multiple";
  /** Controlled selected keys */
  selectedKeys?: Selection;
  /** Selection change handler */
  onSelectionChange?: (keys: Selection) => void;
  /** Current sort state */
  sortDescriptor?: SortDescriptor;
  /** Sort change handler */
  onSortChange?: (descriptor: SortDescriptor) => void;
  /** Additional CSS classes */
  className?: string;
}
/** Table.Header */
export interface TableHeaderProps {
  /** Dynamic column data for render prop pattern */
  columns?: T[];
  /** Static columns or render prop */
  children?: React.ReactNode | (column: T) => React.ReactNode;
}
/** Table.Column */
export interface TableColumnProps {
  /** Column identifier */
  id?: string;
  /** Whether the column is sortable @default false */
  allowsSorting?: boolean;
  /** Whether this column is a row header @default false */
  isRowHeader?: boolean;
  /** Default width for resizable columns */
  defaultWidth?: string | number;
  /** Minimum width for resizable columns */
  minWidth?: number;
  /** Column content or render prop with sort direction */
  children?: React.ReactNode | (values: ColumnRenderProps) => React.ReactNode;
}
/** Table.Body */
export interface TableBodyProps {
  /** Dynamic row data for render prop pattern */
  items?: T[];
  /** Content to display when the table is empty */
  renderEmptyState?: () => React.ReactNode;
  /** Static rows or render prop */
  children?: React.ReactNode | (item: T) => React.ReactNode;
}
/** Table.Row */
export interface TableRowProps {
  /** Row identifier */
  id?: string | number;
  /** Additional CSS classes */
  className?: string;
  /** Row cells */
  children?: React.ReactNode;
}
/** Table.Cell */
export interface TableCellProps {
  /** Additional CSS classes */
  className?: string;
  /** Cell content */
  children?: React.ReactNode;
}
/** Table.SortableColumnHeader */
export interface TableSortableColumnHeaderProps {
  /** Current sort direction. Pass through from the Table.Column render prop. */
  sortDirection?: "ascending" | "descending";
  /** Whether to render the sort indicator icon when a direction is set. @default true */
  showIndicator?: boolean;
  /** Custom indicator element. Overrides the default chevron and receives a data-direction attribute. */
  indicator?: React.ReactNode;
  /** Additional CSS classes for the wrapper. */
  className?: string;
  /** Column label content */
  children?: React.ReactNode;
}
/** Table.Footer */
export interface TableFooterProps {
  /** Additional CSS classes */
  className?: string;
  /** Footer content (e.g., pagination) */
  children?: React.ReactNode;
}
/** Table.ColumnResizer */
export interface TableColumnResizerProps {
  /** Additional CSS classes */
  className?: string;
}
/** Table.ResizableContainer */
export interface TableResizableContainerProps {
  /** Additional CSS classes */
  className?: string;
  /** Table.Content element */
  children?: React.ReactNode;
}
/** Table.LoadMore */
export interface TableLoadMoreProps {
  /** Whether data is currently loading @default false */
  isLoading?: boolean;
  /** Handler called when the sentinel row is visible */
  onLoadMore?: () => void;
  /** Loading indicator content */
  children?: React.ReactNode;
}
/** Table.LoadMoreContent */
export interface TableLoadMoreContentProps {
  /** Additional CSS classes */
  className?: string;
  /** Loading indicator content (e.g., Spinner) */
  children?: React.ReactNode;
}
/** Table.Collection */
export interface TableCollectionProps {
  /** Collection items */
  items?: T[];
  /** Render prop for each item */
  children?: (item: T) => React.ReactNode;
}
/** Tables display structured data in rows and columns with support for sorting, selection, column resizing, and infinite scrolling. */
export declare const Table: React.FC<TableProps> & { ScrollContainer: React.FC<TableScrollContainerProps>; Content: React.FC<TableContentProps>; Header: React.FC<TableHeaderProps>; Column: React.FC<TableColumnProps>; Body: React.FC<TableBodyProps>; Row: React.FC<TableRowProps>; Cell: React.FC<TableCellProps>; SortableColumnHeader: React.FC<TableSortableColumnHeaderProps>; Footer: React.FC<TableFooterProps>; ColumnResizer: React.FC<TableColumnResizerProps>; ResizableContainer: React.FC<TableResizableContainerProps>; LoadMore: React.FC<TableLoadMoreProps>; LoadMoreContent: React.FC<TableLoadMoreContentProps>; Collection: React.FC<TableCollectionProps>; };

/** Avatar */
export interface AvatarProps {
  /** Avatar size @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** Fallback color theme @default 'default' */
  color?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  /** Visual style variant @default 'default' */
  variant?: 'default' | 'soft';
  /** Additional CSS classes */
  className?: string;
}
/** Avatar.Image */
export interface AvatarImageProps {
  /** Image source URL */
  src?: string;
  /** The image srcset attribute for responsive images */
  srcSet?: string;
  /** The image sizes attribute for responsive images */
  sizes?: string;
  /** Alternative text for the image */
  alt?: string;
  /** Merge props onto the child element (e.g. next/image) instead of rendering a native img @default false */
  asChild?: boolean;
  /** Callback when the image loads successfully */
  onLoad?: (event: SyntheticEvent<HTMLImageElement>) => void;
  /** Callback when there's an error loading the image */
  onError?: (event: SyntheticEvent<HTMLImageElement>) => void;
  /** CORS setting for the image request */
  crossOrigin?: 'anonymous' | 'use-credentials';
  /** Native lazy loading attribute */
  loading?: 'eager' | 'lazy';
  /** Additional CSS classes */
  className?: string;
}
/** Avatar.Fallback */
export interface AvatarFallbackProps {
  /** Delay before showing fallback (prevents flash) */
  delayMs?: number;
  /** Override color from parent */
  color?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  /** Additional CSS classes */
  className?: string;
}
/** Display user profile images with customizable fallback content. */
export declare const Avatar: React.FC<AvatarProps> & { Image: React.FC<AvatarImageProps>; Fallback: React.FC<AvatarFallbackProps>; };

/** AvatarGroup */
export interface AvatarGroupProps {
  /** Size applied to child Avatars (and the overflow count) when they omit size (synced with Avatar) @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** Color applied to child Avatars (and the overflow count) when they omit color */
  color?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  /** Variant applied to child Avatars (and the overflow count) when they omit variant */
  variant?: 'default' | 'soft';
  /** Maximum number of avatar children to render; omit to show all */
  max?: number;
  /** Whether to use a wrapping grid layout without overlap @default false */
  isGrid?: boolean;
  /** Stacked overlap style: transparent seam (default) or box-shadow ring; ignored when isGrid @default 'clip' */
  overlap?: 'clip' | 'ring';
  /** Additional CSS classes */
  className?: string;
  /** Avatar components (and optional AvatarGroup.Count) to group together */
  children?: React.ReactNode;
}
/** AvatarGroup.Count */
export interface AvatarGroupCountProps {
  /** Count content (e.g. +3) */
  children?: React.ReactNode;
  /** Override size from the group */
  size?: 'sm' | 'md' | 'lg';
  /** Override color from the group */
  color?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  /** Override variant from the group */
  variant?: 'default' | 'soft';
  /** Additional CSS classes */
  className?: string;
}
/** Display a stacked or grid group of avatars with overflow counting. */
export declare const AvatarGroup: React.FC<AvatarGroupProps> & { Count: React.FC<AvatarGroupCountProps>; };

/** Badge */
export interface BadgeProps {
  /** Content to display inside the badge (text, number, or icon). When omitted, renders as a dot. */
  children?: React.ReactNode;
  /** Additional CSS classes for the root element */
  className?: string;
  /** Color variant of the badge @default "default" */
  color?: "default" | "accent" | "success" | "warning" | "danger";
  /** Visual style variant @default "primary" */
  variant?: "primary" | "secondary" | "soft";
  /** Size of the badge @default "md" */
  size?: "sm" | "md" | "lg";
  /** Position of the badge relative to its anchor @default "top-right" */
  placement?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
}
/** Badge.Anchor */
export interface BadgeAnchorProps {
  /** The element to anchor the badge to, plus the Badge itself */
  children?: React.ReactNode;
  /** Additional CSS classes for the anchor wrapper */
  className?: string;
}
/** Badge.Label */
export interface BadgeLabelProps {
  /** Label text content */
  children?: React.ReactNode;
  /** Additional CSS classes for the label slot */
  className?: string;
}
/** Displays a small indicator positioned relative to another element, commonly used for notification counts, status dots, and labels. */
export declare const Badge: React.FC<BadgeProps> & { Anchor: React.FC<BadgeAnchorProps>; Label: React.FC<BadgeLabelProps>; };

/** Alert */
export interface AlertProps {
  /** The visual status of the alert @default "default" */
  status?: "default" | "accent" | "success" | "warning" | "danger";
  /** Additional CSS classes */
  className?: string;
  /** The alert content */
  children?: ReactNode;
}
/** Alert.Indicator */
export interface AlertIndicatorProps {
  /** Additional CSS classes */
  className?: string;
  /** Custom indicator icon (defaults to status icon) */
  children?: ReactNode;
}
/** Alert.Content */
export interface AlertContentProps {
  /** Additional CSS classes */
  className?: string;
  /** Content (typically Title and Description) */
  children?: ReactNode;
}
/** Alert.Title */
export interface AlertTitleProps {
  /** Additional CSS classes */
  className?: string;
  /** The alert title text */
  children?: ReactNode;
}
/** Alert.Description */
export interface AlertDescriptionProps {
  /** Additional CSS classes */
  className?: string;
  /** The alert description text */
  children?: ReactNode;
}
/** Display important messages and notifications to users with status indicators. */
export declare const Alert: React.FC<AlertProps> & { Indicator: React.FC<AlertIndicatorProps>; Content: React.FC<AlertContentProps>; Title: React.FC<AlertTitleProps>; Description: React.FC<AlertDescriptionProps>; };

/** Meter */
export interface MeterProps {
  /** The current value @default 0 */
  value?: number;
  /** The minimum value @default 0 */
  minValue?: number;
  /** The maximum value @default 100 */
  maxValue?: number;
  /** Size of the meter track @default "md" */
  size?: "sm" | "md" | "lg";
  /** Color of the fill bar @default "accent" */
  color?: "default" | "accent" | "success" | "warning" | "danger";
  /** Number format for the value display @default {style: 'percent'} */
  formatOptions?: Intl.NumberFormatOptions;
  /** Custom value label content */
  valueLabel?: ReactNode;
  /** Content or render prop */
  children?: ReactNode | (values: MeterRenderProps) => ReactNode;
}
/** A meter represents a quantity within a known range, or a fractional value. */
export declare const Meter: React.FC<MeterProps>;

/** ProgressBar */
export interface ProgressBarProps {
  /** The current value @default 0 */
  value?: number;
  /** The minimum value @default 0 */
  minValue?: number;
  /** The maximum value @default 100 */
  maxValue?: number;
  /** Whether progress is indeterminate @default false */
  isIndeterminate?: boolean;
  /** Size of the progress track @default "md" */
  size?: "sm" | "md" | "lg";
  /** Color of the fill bar @default "accent" */
  color?: "default" | "accent" | "success" | "warning" | "danger";
  /** Number format for the value display @default {style: 'percent'} */
  formatOptions?: Intl.NumberFormatOptions;
  /** Custom value label content */
  valueLabel?: ReactNode;
  /** Content or render prop */
  children?: ReactNode | (values: ProgressBarRenderProps) => ReactNode;
}
/** A progress bar shows either determinate or indeterminate progress of an operation over time. */
export declare const ProgressBar: React.FC<ProgressBarProps>;

/** ProgressCircle */
export interface ProgressCircleProps {
  /** The current value @default 0 */
  value?: number;
  /** The minimum value @default 0 */
  minValue?: number;
  /** The maximum value @default 100 */
  maxValue?: number;
  /** Whether progress is indeterminate @default false */
  isIndeterminate?: boolean;
  /** Size of the circle @default "md" */
  size?: "sm" | "md" | "lg";
  /** Color of the progress arc @default "accent" */
  color?: "default" | "accent" | "success" | "warning" | "danger";
  /** Number format for the value display @default {style: 'percent'} */
  formatOptions?: Intl.NumberFormatOptions;
  /** Content or render prop */
  children?: ReactNode | (values: ProgressBarRenderProps) => ReactNode;
}
/** A circular progress indicator that shows determinate or indeterminate progress. */
export declare const ProgressCircle: React.FC<ProgressCircleProps>;

/** Spinner */
export interface SpinnerProps {
  /** Size of the spinner @default "md" */
  size?: "sm" | "md" | "lg" | "xl";
  /** Color variant of the spinner @default "accent" */
  color?: "current" | "accent" | "success" | "warning" | "danger";
  /** Additional CSS classes */
  className?: string;
}
/** A loading indicator component to show pending states. */
export declare const Spinner: React.FC<SpinnerProps>;

/** Skeleton */
export interface SkeletonProps {
  /** The animation type for the skeleton. Can be globally configured via --skeleton-animation CSS variable @default "shimmer" or CSS variable */
  animationType?: "shimmer" | "pulse" | "none";
  /** Additional CSS classes */
  className?: string;
}
/** Skeleton is a placeholder to show a loading state and the expected shape of a component. */
export declare const Skeleton: React.FC<SkeletonProps>;

/** Sheet */
export interface SheetProps { isOpen?: boolean; defaultOpen?: boolean; onOpenChange?: (isOpen: boolean) => void; children?: React.ReactNode; }
/** Bottom sheet with a drag handle. Parts: Trigger, Backdrop, Content, Dialog, Handle, Header, Heading, Body, Footer, Close, CloseTrigger. */
export declare const Sheet: React.FC<SheetProps> & { Trigger: React.FC<any>; Backdrop: React.FC<any>; Content: React.FC<any>; Dialog: React.FC<any>; Handle: React.FC<any>; Header: React.FC<any>; Heading: React.FC<any>; Body: React.FC<any>; Footer: React.FC<any>; Close: React.FC<any>; CloseTrigger: React.FC<any>; };

/** Toast */
export interface ToastProviderProps { placement?: 'top' | 'top start' | 'top end' | 'bottom' | 'bottom start' | 'bottom end'; maxVisibleToasts?: number; className?: string; }
/** Toast region. Mount <Toast.Provider /> once, then call toast(). Parts: Provider, Content, Indicator, Title, Description, ActionButton, CloseButton. */
export declare const Toast: React.FC<any> & { Provider: React.FC<ToastProviderProps>; Content: React.FC<any>; Indicator: React.FC<any>; Title: React.FC<any>; Description: React.FC<any>; ActionButton: React.FC<any>; CloseButton: React.FC<any>; };

/** EmptyState */
export interface EmptyStateProps { className?: string; children?: React.ReactNode; }
/** Centred placeholder for an empty list or page: icon tile, title, line, action. */
export declare const EmptyState: React.FC<EmptyStateProps>;

/** Date helpers re-exported from @internationalized/date: parseDate('2026-12-03'), parseTime('09:30'), today(getLocalTimeZone()). */
export declare function parseDate(value: string): unknown;
export declare function parseTime(value: string): unknown;
export declare function parseDateTime(value: string): unknown;
export declare function today(timeZone: string): unknown;
export declare function now(timeZone: string): unknown;
export declare function getLocalTimeZone(): string;
export declare const CalendarDate: unknown;
export declare const Time: unknown;

/** toast(title, { description, ... }); toast.success / toast.danger / toast.warning / toast.info. Needs <Toast.Provider /> mounted once. */
export declare const toast: ((title: React.ReactNode, options?: { description?: React.ReactNode; timeout?: number; actionProps?: object }) => string) & {
  success: typeof toast; danger: typeof toast; warning: typeof toast; info: typeof toast; close: (key: string) => void; };
export declare const toastQueue: unknown;
/** React Aria helpers re-exported for filtering, list data, overlay state, colours and locale. */
export declare function useFilter(options?: { sensitivity?: 'base' | 'accent' | 'case' | 'variant' }): { contains(a: string, b: string): boolean; startsWith(a: string, b: string): boolean; endsWith(a: string, b: string): boolean };
export declare function useListData<T>(options: { initialItems?: T[]; getKey?: (item: T) => string | number; filter?: (item: T, text: string) => boolean }): unknown;
export declare function useOverlayState(props?: { isOpen?: boolean; defaultOpen?: boolean; onOpenChange?: (o: boolean) => void }): { isOpen: boolean; open(): void; close(): void; toggle(): void; setOpen(o: boolean): void };
export declare function parseColor(value: string): unknown;
export declare function useLocale(): { locale: string; direction: 'ltr' | 'rtl' };
/** class-name joiner with tailwind-merge */
export declare function cn(...classes: unknown[]): string;

/** Sidebar */
export interface SidebarProps extends React.HTMLAttributes<HTMLElement> {
  /** Whether the sidebar is a 52px icon rail (controlled) */
  collapsed?: boolean;
  /** Start as a rail (uncontrolled) @default false */
  defaultCollapsed?: boolean;
  /** Called with the new state when Sidebar.CollapseButton is pressed */
  onCollapsedChange?: (collapsed: boolean) => void;
}
/** Sidebar.WorkspaceLabel */
export interface SidebarWorkspaceLabelProps {
  /** The workspace's name */
  name?: string;
  /** One or two characters for the tile @default the name's first letter */
  monogram?: string;
  /** A picture for the tile, in place of the monogram */
  src?: string;
  /** A dashed tile and a muted name, for when there is no workspace @default false */
  placeholder?: boolean;
  /** Show the chevron that says a menu opens @default true */
  chevron?: boolean;
}
/** Sidebar.Workspace */
export interface SidebarWorkspaceProps extends SidebarWorkspaceLabelProps, React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Press handler (onClick works too) */
  onPress?: (e: unknown) => void;
}
/** Sidebar.CollapseButton */
export interface SidebarCollapseButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Press handler (onClick works too); the sidebar toggles after it */
  onPress?: (e: unknown) => void;
}
/** Sidebar.Section */
export interface SidebarSectionProps extends Omit<React.HTMLAttributes<HTMLElement>, 'label'> {
  /** A label shown above the rows; it also names the section */
  label?: React.ReactNode;
}
/** Sidebar.Item */
export interface SidebarItemProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> {
  /** An icon's name from Icons, such as 'Group', or an element */
  icon?: string | React.ReactNode;
  /** With an href the item is a link; without, a button */
  href?: string;
  /** The page the person is on @default false */
  current?: boolean;
  /** A quiet number or short text at the end of the row */
  count?: React.ReactNode;
  /** Press handler (onClick works too) */
  onPress?: (e: unknown) => void;
  /** The label */
  children?: React.ReactNode;
}
/** Sidebar.AccountLabel */
export interface SidebarAccountLabelProps {
  /** The person's name */
  name?: string;
  /** Initials for the avatar @default from the name */
  initials?: string;
  /** The person's picture */
  src?: string;
  /** Show the three dots that say a menu opens; turn off when an action sits beside the account @default true */
  chevron?: boolean;
}
/** Sidebar.ActionLabel */
export interface SidebarActionLabelProps {
  /** An icon's name from Icons, such as 'Bell', or an element */
  icon?: string | React.ReactNode;
  /** A count on the icon; absent, empty or 0 draws no badge */
  count?: React.ReactNode;
  /** The count's colour @default the Badge's ink */
  color?: 'danger' | 'accent' | 'success';
}
/** Sidebar.Action */
export interface SidebarActionProps extends SidebarActionLabelProps, Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  /** Press handler (onClick works too) */
  onPress?: (e: unknown) => void;
}
/** Sidebar.Account */
export interface SidebarAccountProps extends SidebarAccountLabelProps, React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Press handler (onClick works too) */
  onPress?: (e: unknown) => void;
}
/** An app sidebar that takes your own entries, in the kit's SidebarNav look, with a footer action and a collapse to an icon rail. */
export declare const Sidebar: React.FC<SidebarProps> & { Header: React.FC<React.HTMLAttributes<HTMLDivElement>>; Workspace: React.FC<SidebarWorkspaceProps>; WorkspaceLabel: React.FC<SidebarWorkspaceLabelProps>; CollapseButton: React.FC<SidebarCollapseButtonProps>; Content: React.FC<React.HTMLAttributes<HTMLDivElement>>; Section: React.FC<SidebarSectionProps>; Item: React.FC<SidebarItemProps>; Spacer: React.FC<React.HTMLAttributes<HTMLDivElement>>; Footer: React.FC<React.HTMLAttributes<HTMLDivElement>>; Account: React.FC<SidebarAccountProps>; AccountLabel: React.FC<SidebarAccountLabelProps>; Action: React.FC<SidebarActionProps>; ActionLabel: React.FC<SidebarActionLabelProps>; };

/** QrCode */
export interface QrCodeProps extends React.SVGAttributes<SVGSVGElement> {
  /** The text to encode */
  value: string;
  /** The tile's side, in px @default 160 */
  size?: number;
  /** Error correction: higher survives more damage and makes a denser code @default 'M' */
  level?: 'L' | 'M' | 'Q' | 'H';
  /** The quiet zone inside the tile, in modules @default 4 */
  margin?: number;
}
/** A QR code drawn from a string, on a tile that stays light in every theme. */
export declare const QrCode: React.FC<QrCodeProps>;

declare global { interface Window { BeautifulUI: { Button: typeof Button; ButtonGroup: typeof ButtonGroup; ToggleButton: typeof ToggleButton; ToggleButtonGroup: typeof ToggleButtonGroup; CloseButton: typeof CloseButton; Toolbar: typeof Toolbar; TextField: typeof TextField; Input: typeof Input; TextArea: typeof TextArea; InputGroup: typeof InputGroup; NumberField: typeof NumberField; SearchField: typeof SearchField; InputOTP: typeof InputOTP; Label: typeof Label; Description: typeof Description; FieldError: typeof FieldError; ErrorMessage: typeof ErrorMessage; Form: typeof Form; Fieldset: typeof Fieldset; Checkbox: typeof Checkbox; CheckboxGroup: typeof CheckboxGroup; RadioGroup: typeof RadioGroup; Switch: typeof Switch; Slider: typeof Slider; Select: typeof Select; ComboBox: typeof ComboBox; Autocomplete: typeof Autocomplete; ListBox: typeof ListBox; TagGroup: typeof TagGroup; DateField: typeof DateField; TimeField: typeof TimeField; DatePicker: typeof DatePicker; DateRangePicker: typeof DateRangePicker; Calendar: typeof Calendar; RangeCalendar: typeof RangeCalendar; ColorSwatch: typeof ColorSwatch; ColorSwatchPicker: typeof ColorSwatchPicker; ColorArea: typeof ColorArea; ColorSlider: typeof ColorSlider; ColorField: typeof ColorField; ColorPicker: typeof ColorPicker; Modal: typeof Modal; AlertDialog: typeof AlertDialog; Drawer: typeof Drawer; Sheet: typeof Sheet; Popover: typeof Popover; Tooltip: typeof Tooltip; Dropdown: typeof Dropdown; Toast: typeof Toast; Tabs: typeof Tabs; SegmentedControl: typeof SegmentedControl; Breadcrumbs: typeof Breadcrumbs; Pagination: typeof Pagination; Link: typeof Link; Accordion: typeof Accordion; Disclosure: typeof Disclosure; DisclosureGroup: typeof DisclosureGroup; Sidebar: typeof Sidebar; SidebarNav: typeof SidebarNav; SearchList: typeof SearchList; GlideMenu: typeof GlideMenu; Card: typeof Card; Surface: typeof Surface; Separator: typeof Separator; ScrollShadow: typeof ScrollShadow; EmptyState: typeof EmptyState; Typography: typeof Typography; Kbd: typeof Kbd; Table: typeof Table; Avatar: typeof Avatar; AvatarGroup: typeof AvatarGroup; Badge: typeof Badge; QrCode: typeof QrCode; Chip: typeof Chip; StatusPill: typeof StatusPill; EntityChip: typeof EntityChip; ValuePill: typeof ValuePill; TextRow: typeof TextRow; RecordsTable: typeof RecordsTable; FilterTable: typeof FilterTable; DiffTable: typeof DiffTable; Alert: typeof Alert; Meter: typeof Meter; ProgressBar: typeof ProgressBar; ProgressCircle: typeof ProgressCircle; ProgressRing: typeof ProgressRing; Spinner: typeof Spinner; Skeleton: typeof Skeleton; Shimmer: typeof Shimmer; LoadingState: typeof LoadingState; ThinkingState: typeof ThinkingState; StreamingText: typeof StreamingText; StreamText: typeof StreamText; ChatComposer: typeof ChatComposer; PromptBar: typeof PromptBar; ApprovalCard: typeof ApprovalCard; TaskRows: typeof TaskRows; RecommendationCard: typeof RecommendationCard; ContextCards: typeof ContextCards; FineTuneCard: typeof FineTuneCard; Flowchart: typeof Flowchart; InsightCards: typeof InsightCards; CodeBlock: typeof CodeBlock; ToolChips: typeof ToolChips; SelectionActions: typeof SelectionActions; AgentScreen: typeof AgentScreen; Icons: typeof Icons; buttonVariants: typeof buttonVariants; Monogram: typeof Monogram; toast: typeof toast; toastQueue: typeof toastQueue; useFilter: typeof useFilter; useListData: typeof useListData; useOverlayState: typeof useOverlayState; parseColor: typeof parseColor; useLocale: typeof useLocale; cn: typeof cn; parseDate: typeof parseDate; parseTime: typeof parseTime; parseDateTime: typeof parseDateTime; today: typeof today; now: typeof now; getLocalTimeZone: typeof getLocalTimeZone; CalendarDate: typeof CalendarDate; Time: typeof Time; } } }
