# Beautiful UI

Crisp, quiet interface design for real apps: cool near-white surfaces, hairline edges, soft layered shadows, Inter tuned tight, and colour used only where it means something. This system is built from [Beautiful UI](https://github.com/slev12397/beautiful-ui) (MIT, `main@44a274e`): its tokens, its atoms and all 21 of its AI-native primitives, unchanged. The kit ships no app components (no selects, dialogs, date pickers, tables with selection…), so this system adds 73 of them, drawn in the kit's own language.

How the additions are made: their behaviour and accessibility come from React Aria Components through HeroUI v3's headless parts; their entire look comes from this system's stylesheet, written from Beautiful UI's tokens and patterns. None of HeroUI's styles are loaded, and where the kit already has a component (Button, Switch, Chip, segmented control, sidebar, tables) the kit's own version is the one exported. Two additions are plain React with no HeroUI part: `Sidebar`, the kit's sidebar look as a component that takes your own entries, and `QrCode`.

## Using the components

Everything is on `window.BeautifulUI`. Load `components/bundle.css` (tokens for both themes, the two typefaces, every component style) and `components/bundle.js` after React. React comes from the host page: 18 or 19 both work.

```jsx
const { Button, Modal, TextField, Label, Input, Select, ListBox, Icons, buttonVariants, toast, Toast } = window.BeautifulUI;

<Button variant="primary">Save changes</Button>
<Button size="sm"><Icons.Plus width={14} height={14} />New project</Button>

// Overlay triggers are not Buttons: give them the Button look with buttonVariants
<Modal>
  <Modal.Trigger className={buttonVariants({ variant: 'secondary', size: 'md' })}>Invite people</Modal.Trigger>
  …
</Modal>

// Toasts: mount the region once, then call toast()
<Toast.Provider />
toast.success('Invite sent', { description: 'Omar will get an email shortly.' });
```

- **Dark theme:** `data-theme="dark"` (or the class `dark`) on `<html>` or any ancestor. Every token flips; nothing else changes.
- **Tailwind utilities** used by the kit are compiled in: `bg-surface`, `text-ink-2`, `shadow-card`, `rounded-control`, `rounded-window`, `text-[13px]`… Use them for layout glue around components.
- **Dates:** `parseDate('2026-12-03')`, `parseTime('09:30')`, `today(getLocalTimeZone())` are exported for date fields and calendars.
- **Icons:** `Icons.<Name>`, 256 iconoir icons at 16px and stroke 1.8; the Icons card lists every name.
- **Primitives are demos.** `LoadingState`, `ApprovalCard`, `RecordsTable`, `SidebarNav` and the other AI primitives render the kit's built-in sample content (an ice-cream business). Show them as they are, choose a `variant` where listed, and rebuild the same look around your own data with the tokens and atoms. For a sidebar the rebuilding is done: use `Sidebar`.

## Content

Beautiful UI reads like a calm, competent tool. Words are short and concrete.

- **Sentence case everywhere**: buttons, titles, menu items. "Invite people", not "Invite People".
- **Buttons say the action**: "Send invites", "Delete workspace", "Apply 3 changes". Cancel is "Cancel".
- **Errors say how to fix it**: "Enter a complete email address", never "Invalid input".
- **Numbers are tabular** (`tabular-nums`) wherever they line up or change: tables, meters, timers, counts. Units in `ink-3` beside the value ("6.2 GB of 10 GB").
- **Status words, not sentences**: Active, Invited, Needs review, Failed, each in a StatusPill with its dot.
- **No exclamation marks, no emoji** in UI copy.

## Visual foundations

### Colour is a condiment

The interface is neutral ink on cool, blue-tinted neutrals. Colour appears in dots, pills and one primary action, and nowhere else.

- **Ink ramp for text**: `ink` for what matters, `ink-2` for what supports it, `ink-3` for hints. Secondary gets colour, not weight: lighter text, same 400/500 weight.
- **One filled action per view**: the `primary` button is `ink`, not blue. `accent` (blue) fills are kept for the single upsell or commit moment; `success` (green) for approve in agent flows. `danger` (red) is for the one action that destroys something, in the dialog that confirms it.
- **Accent marks state**: focus rings, checked controls, the selected date, links, progress. `accent-ink` for accent text, `accent-tint` for selected fills.
- **Semantic colour** (`green`, `orange`, `red`) lives in status pills with a dot, toast icons, deltas and destructive actions. Never a coloured card or banner background.
- **Two themes from one source**: light is near-white `page` with white `surface`; dark is deep slate with lifted slate surfaces. Same token names in both.

### Depth: rings and soft light

Layers are separated by a crisp 1px ring plus very soft, many-layered shadows (single-digit opacities), never by heavy borders.

| Level | Token | Used for |
| --- | --- | --- |
| Flat | `shadow-hairline` | inset tiles, nested cards, chips |
| Button | `shadow-btn` | secondary buttons, the raised segment, slider thumbs |
| Card | `shadow-card` | cards, tables, alerts |
| Raised | `shadow-raised` | floating toolbars, the current page |
| Overlay | `shadow-overlay` | popovers, menus, dialogs, toasts |

Surfaces step `page` → `canvas` → `surface` → `inset`; `hover` and `hover-2` are the only interaction fills. In dark mode the ring becomes a faint light edge.

### Type

Inter with `cv11` and `ss01` on (the single-storey a and open digits), body at 14px / 1.5 with -0.01em tracking; JetBrains Mono for code, IDs and keys. The interface lives at 13px; tables at 12.5px; helper text at 12px; captions and tooltips at 11.5px. Page titles are large and light (26px regular, -0.02em); headings above 14px are semibold with tight tracking. Weights are 400, 500 and 600 only.

### Shape

Tight radii: chip 6 · control 8 · card 10 · window 14. Every button, segmented track, status pill, switch and avatar is a full pill. Dialogs, drawers, popovers and menus use the window radius.

### Spacing

A 4px grid. 6px between a label and its field, 8px between controls, 12px inside list cards, 16-20px card padding, 24px dialog padding. Controls are 36px tall (sm 27-32px); menu rows 32px; table rows 35px.

### Motion

Strong ease-out curves (`cubic-bezier(0.23, 1, 0.32, 1)`), short durations: hovers 140-150ms, menus pop in over 160-180ms from 0.96 scale, dialogs over 250ms. Buttons and toggles press to 0.96. Menu highlights glide between rows instead of flashing. Everything respects `prefers-reduced-motion`.

Components bring their own motion. For what an app moves itself, `bundle.css` has a few utility classes, each playing once: `motion-fade-in` (150ms) for a line or content that appears and `motion-fade-out` (140ms) for one that goes; `motion-rise-in` (6px up, 200ms) for something that arrives; `motion-row-in` and `motion-row-out` for a row joining or leaving a list (the row's height goes in `--motion-row-height`, 35px by default); and `motion-open` with `motion-turn` for details that open under their row (`data-open="true"` on both). Their durations are the variables `--motion-fade`, `--motion-exit`, `--motion-rise`, `--motion-open` and `--motion-turn`. Nothing loops: where even a loading shimmer is unwanted, Skeleton takes `animationType="none"`.

## Iconography

Outline icons with round caps, 16px at a 1.8 stroke (14px in small buttons, 15px in menu rows), in `currentColor` so they take the text colour beside them: `ink-2` or `ink-3` next to labels, `ink` when active. The kit itself draws inline SVGs in this style and uses iconoir; this system exports 256 iconoir icons as `Icons`. Icons are decorative by default; an icon-only button carries an `aria-label` and usually a Tooltip.

## Components

- **Kit originals** (unchanged, but for Button's added `danger` variant): Button and `buttonVariants`, Switch, Chip, StatusPill, EntityChip and Monogram, ValuePill, TextRow, ProgressRing, Shimmer, StreamText, SegmentedControl, GlideMenu, and the primitives LoadingState, ThinkingState, StreamingText, ChatComposer, PromptBar, ApprovalCard, TaskRows, RecommendationCard, ContextCards, DiffTable, FineTuneCard, FilterTable, RecordsTable, SidebarNav, Flowchart, InsightCards, CodeBlock, ToolChips, SearchList, SelectionActions, AgentScreen.
- **Additions** (Beautiful UI look, React Aria behaviour): forms (TextField, Input, TextArea, InputGroup, NumberField, SearchField, InputOTP, Checkbox, CheckboxGroup, RadioGroup, Slider, Form, Fieldset and field text), pickers (Select, ComboBox, Autocomplete, ListBox, TagGroup), date and time (DateField, TimeField, DatePicker, DateRangePicker, Calendar, RangeCalendar), colour (ColorSwatch, ColorSwatchPicker, ColorArea, ColorSlider, ColorField, ColorPicker), overlays (Modal, AlertDialog, Drawer, Sheet, Popover, Tooltip, Dropdown, Toast), navigation (Sidebar, Tabs, Breadcrumbs, Pagination, Link, Accordion, Disclosure, DisclosureGroup), layout (Card, Surface, Separator, ScrollShadow, EmptyState, Typography, Kbd), data (Table, Avatar, AvatarGroup, Badge, QrCode) and feedback (Alert, Meter, ProgressBar, ProgressCircle, Spinner, Skeleton), plus ButtonGroup, ToggleButton, ToggleButtonGroup, CloseButton and Toolbar.

Each card's README says how it is drawn, when to use it, and gives a working example.

## Accessibility notes

Text meets 4.5:1 for `ink` and `ink-2` in both themes. The source's own choices below it are kept and flagged in their token notes: `ink-3` (2.7:1 light) is for placeholders and hints only; white on `accent` (3.6:1 light) only for short 14px medium button labels; `green`, `orange` and `red` text on their tints sits around 3:1 in light, which is why status always carries a dot or icon. `line-strong` control rings are 1.3:1: buttons stay recognisable by shape, fill and label.

## Differences from the kit

- **Central Icons** (a paid set) in `SidebarNav` are swapped for the closest iconoir icons. Nothing paid ships here.
- **AgentScreen's** placeholder was a photo-filled desktop capture served from the kit's site; it is a neutral drawn desktop here.
- The kit's **global focus ring** sits in the base layer so components can refine it (menus and list rows show focus as the hover fill, as the kit's GlideMenu does).
- **Button has a `danger` variant** the kit does not: a red fill for the one action that destroys something. It wraps the kit's Button, whose file is untouched, and `buttonVariants` takes it too.
- **Two repairs for the dark theme**, made in this system's stylesheet with the components left as they are. The red button stays red with a white label in dark, where the kit turned it white. And the Switch's knob takes `canvas` when on, so it shows on the light track in dark. Light looks as before.
- **Not included**: the gallery and harness site chrome, interaction sounds, analytics.

## Logo

The kit's mark (Logos group) identifies the source kit only. Products built with this system use their own logo; when there is none, set the product name in Inter 600 at -0.02em in `ink`.

## Fonts

`fonts/InterVariable.woff2` (Inter 4.1, OFL-1.1) and `fonts/JetBrainsMono-latin.woff2` (JetBrains Mono, OFL-1.1, Latin incl. å ä ö). The stylesheet declares both; on other surfaces load Inter and JetBrains Mono from Google Fonts.
