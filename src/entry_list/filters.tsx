// The filters over the entries of a log, each a button that opens a small popover: what happened, and when
// (`Dlg-10-Filters.dc.html`), with the button and the parts of a list of choices that an area draws a filter
// of its own with, such as who did it.

import { type ReactNode, type RefObject, useRef, useState } from 'react';
import {
  Button,
  buttonVariants,
  Checkbox,
  DateField,
  Icons,
  Label,
  Popover,
  Radio,
  RadioGroup,
  SearchField,
} from '../components';
import { type LostFocus, useGivesFocusOn, useLosesFocus, useOpening } from '../shell';
import { type LoggedActions, MOST } from './entries';
import { type Day, SPANS, type Span, type When, wordsOf } from './when';
import { say } from './words';

/** What takes the focus of a filter that the page may lose, such as one of whom the person may read no more. */
export interface Going {
  /** What holds the focus that the filter's button takes with it as it goes. */
  readonly focus: LostFocus;
  /** Gives the focus on, as the filter goes while its popover is open. */
  readonly giveFocus: () => void;
}

/** A filter that stays, as those of every log do. */
const STAYS: Going = { focus: { lost: false, lose: () => undefined }, giveFocus: () => undefined };

/** What the button of a filter takes. */
interface FilterProps {
  /** Its words, which say what is chosen, such as `2 actions`. */
  readonly words: string;
  /** The name of what it opens. */
  readonly name: string;
  /** What the popover holds, which is drawn anew each time that it opens. */
  readonly children: ReactNode;
  /** Takes the button, to which the page gives focus. */
  readonly button?: RefObject<HTMLDivElement | null>;
  /** What the page gives a filter that it may lose. */
  readonly going?: Going;
}

/** The button of a filter, which opens its popover. */
export function Filter({ words, name, children, button, going = STAYS }: FilterProps) {
  const [isOpen, setOpen] = useState(false);
  const opening = useOpening(isOpen);
  const own = useLosesFocus<HTMLDivElement>(going.focus);
  const trigger = button ?? own;
  // Read at the press, and not as the popover closes, when React may be about to give the ref the button anew.
  const opener = useRef<Element>(null);
  useGivesFocusOn(isOpen, opener, going.giveFocus);
  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={(opens) => {
        if (opens) {
          opener.current = trigger.current;
        }
        setOpen(opens);
      }}
    >
      <Popover.Trigger
        ref={trigger}
        className={buttonVariants({ variant: 'secondary', size: 'sm' })}
        aria-haspopup="dialog"
      >
        {words}
        <Icons.NavArrowDown width={14} height={14} />
      </Popover.Trigger>
      <Popover.Content placement="bottom start" className="w-[320px]">
        <Popover.Dialog key={opening} aria-label={name} className="flex flex-col gap-3 p-3.5">
          {children}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

/** What the search field over a filter's choices takes. */
interface SearchChoicesProps {
  /** Its name, which stands in it while it is empty. */
  readonly name: string;
  readonly words: string;
  readonly onChange: (words: string) => void;
  /** Takes the field, to which a list gives focus. */
  readonly field?: RefObject<HTMLInputElement | null>;
}

/** The search field over a filter's choices, on which focus starts. */
export function SearchChoices({ name, words, onChange, field }: SearchChoicesProps) {
  return (
    <SearchField aria-label={name} value={words} onChange={onChange} autoFocus>
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input {...(field === undefined ? {} : { ref: field })} placeholder={name} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

/** What a choice of a filter takes: the ID that is chosen by it, those that are, and what it shows. */
interface ChoiceProps {
  readonly id: string;
  readonly chosen: ReadonlySet<string>;
  readonly onChoose: (chosen: ReadonlySet<string>) => void;
  /** Takes the choice's box, to which a list gives focus. */
  readonly row?: ((box: HTMLElement | null) => void) | undefined;
  readonly children: ReactNode;
}

/** A choice of a filter, of which the person may choose several, up to as many as a request can name. */
export function Choice({ id, chosen, onChoose, row, children }: ChoiceProps) {
  const isChosen = chosen.has(id);
  return (
    <Checkbox
      isSelected={isChosen}
      isDisabled={!isChosen && chosen.size >= MOST}
      onChange={(chooses) =>
        onChoose(new Set(chooses ? [...chosen, id] : [...chosen].filter((each) => each !== id)))
      }
      {...(row === undefined ? {} : { inputRef: row })}
    >
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        {children}
      </Checkbox.Content>
    </Checkbox>
  );
}

/**
 * The foot of a filter's choices: how many are chosen, and the button that chooses none, which is disabled from
 * then on, so that the popover's first control takes the focus that it held.
 */
export function ChosenFoot({ count, onClear }: { readonly count: number; readonly onClear: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 pt-0.5">
      <span className="type-table text-ink-2">{say.chosen(count)}</span>
      <Button
        variant="quiet"
        size="sm"
        isDisabled={count === 0}
        onPress={({ target }) => {
          onClear();
          target.closest('[role="dialog"]')?.querySelector<HTMLElement>('input')?.focus();
        }}
      >
        {say.clear}
      </Button>
    </div>
  );
}

/** What the filter of what happened takes. */
interface ActionFilterProps {
  /** The actions that it offers. */
  readonly actions: LoggedActions;
  readonly chosen: ReadonlySet<string>;
  readonly onChoose: (chosen: ReadonlySet<string>) => void;
  readonly button: RefObject<HTMLDivElement | null>;
}

/** The filter of what happened: each action, by its words over the contract's name of it. */
export function ActionFilter({ button, chosen, ...offers }: ActionFilterProps) {
  const words = chosen.size === 0 ? say.allActions : say.someActions(chosen.size);
  return (
    <Filter words={words} name={say.actions} button={button}>
      <Actions chosen={chosen} {...offers} />
    </Filter>
  );
}

/** The actions whose words, or whose name, hold what the person types in the search field. */
function Actions({ actions, chosen, onChoose }: Omit<ActionFilterProps, 'button'>) {
  const [searched, setSearched] = useState('');
  const sought = searched.trim().toLowerCase();
  const found = Object.entries(actions).filter(
    ([name, { filter }]) => name.includes(sought) || filter.toLowerCase().includes(sought),
  );
  return (
    <>
      <SearchChoices name={say.searchActions} words={searched} onChange={setSearched} />
      <fieldset
        aria-label={say.actions}
        className="m-0 flex max-h-[280px] min-w-0 flex-col gap-2.5 overflow-y-auto border-0 p-0"
      >
        {found.map(([name, { filter }]) => (
          <Choice key={name} id={name} chosen={chosen} onChoose={onChoose}>
            <span className="flex min-w-0 flex-col">
              <span>{filter}</span>
              <span className="type-code text-ink-2">{name}</span>
            </span>
          </Choice>
        ))}
      </fieldset>
      {found.length === 0 ? (
        <p role="status" className="type-ui m-0 text-ink-2">
          {say.noActionsMatch(searched)}
        </p>
      ) : null}
      <ChosenFoot count={chosen.size} onClear={() => onChoose(new Set())} />
    </>
  );
}

/** What the filter of when takes. */
interface WhenFilterProps {
  readonly when: When;
  readonly onChoose: (when: When) => void;
}

/** The filter of when: four ready spans, and two days that the person gives. */
export function WhenFilter({ when, onChoose }: WhenFilterProps) {
  return (
    <Filter words={wordsOf(when)} name={say.when}>
      <RadioGroup
        name="when"
        value={when.span}
        onChange={(span) => onChoose({ ...when, span: span as Span })}
      >
        <Label>{say.when}</Label>
        {SPANS.map(([span, words]) => (
          <Radio key={span} value={span} autoFocus={span === when.span}>
            <Radio.Content>
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              {words}
            </Radio.Content>
          </Radio>
        ))}
      </RadioGroup>
      {when.span === 'between' ? (
        <>
          <DayField label={say.from} day={when.from} onChange={(from) => onChoose({ ...when, from })} />
          <DayField label={say.to} day={when.to} onChange={(to) => onChoose({ ...when, to })} />
        </>
      ) : null}
    </Filter>
  );
}

/** What the field of a day takes. */
interface DayFieldProps {
  readonly label: string;
  readonly day: Day;
  readonly onChange: (day: Day) => void;
}

/** The field of a day, in the order in which the device's region writes one (UI-12). */
function DayField({ label, day, onChange }: DayFieldProps) {
  return (
    <DateField value={day} onChange={onChange} fullWidth>
      <Label>{label}</Label>
      <DateField.Group>
        <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
      </DateField.Group>
    </DateField>
  );
}
