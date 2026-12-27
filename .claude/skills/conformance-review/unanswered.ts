// Prints each mutant of a probe that no test failed on and that has no row, or a row that lacks a part
// of its answer (ADR-0074), and exits with 1 where there is one:
//
//   git log --format=%B <from>..<to> | node .claude/skills/conformance-review/unanswered.ts <report>...
//
// A row is a line `- <mutant> | <yes, no or look> | <why> | <what shows it>`, where `yes` has all four
// parts, `no` the first three, and `look` the first two at least. `<mutant>` is what this program prints
// of the mutant, so with no rows it prints how each row begins.
//
// A report is the `mutation.json` that Stryker writes, the `outcomes.json` of cargo-mutants, or what
// `cargo mutants --list --json` prints. The reports are those of one version of the code, in any order: a
// run's, those of its shards or of each system, and those of the mutants that were made again. A mutant
// needs no row where a test failed on it in one of them, or it didn't build in one, or it outlasted its
// time in two. One that only a list holds was never made, so it is printed whatever its row says.
//
// The row of a mutant may give another line and column than the report, as after a change above it. Such a
// row is printed, since it may have been written for another place that holds the same code.

import { readFileSync, realpathSync } from 'node:fs';

interface Place {
  line: number;
  column: number;
}

interface Mutant {
  /** What tells it from every other mutant, in each report of the run. */
  id: string;
  path: string;
  /** The line and the column where it starts. */
  place: string;
  /** What it changes, as its row says it. */
  change: string;
  /** What became of it, in the report's own word, or {@link LISTED}. */
  outcome: string;
}

interface StrykerReport {
  files: Record<string, { source: string; mutants: StrykerMutant[] }>;
}

interface StrykerMutant {
  mutatorName: string;
  replacement?: string;
  status: string;
  location: { start: Place; end: Place };
}

interface CargoReport {
  /** The run of the code as it is, whose scenario is a text, and that of each mutant. */
  outcomes: { scenario: string | Record<string, { name: string }>; summary: string }[];
}

/** The outcome of a mutant in a list, which says of none what became of it. */
const LISTED = 'Listed';

/** The outcome of a mutant that outlasted its time, in either tool's report. */
const TIMEOUT = 'Timeout';

/** The outcomes of a mutant that a test failed on, or that didn't build. */
const SETTLED = ['Killed', 'CompileError', 'CaughtMutant', 'Unviable'];

/** The start of a mutant's text in a row: its path, then its line and its column. */
const START = /^(\S+?)[ :](\d+:\d+):? (.*)$/;

/** `text` on one line, with its middle left out where it is long. */
function short(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 100 ? `${line.slice(0, 60)} … ${line.slice(-30)}` : line;
}

function strykerMutants(report: StrykerReport): Mutant[] {
  return Object.entries(report.files).flatMap(([path, { source, mutants }]) => {
    const lines = source.split('\n');
    return mutants.map(({ mutatorName, replacement = '', status, location: { start, end } }) => {
      const changed = lines.slice(start.line - 1, end.line);
      changed.push((changed.pop() ?? '').slice(0, end.column - 1));
      const text = changed.join('\n').slice(start.column - 1);
      return {
        id: JSON.stringify([path, start, end, mutatorName, replacement]),
        path,
        place: `${start.line}:${start.column}`,
        change: `\`${short(text)}\` made \`${short(replacement)}\``,
        outcome: status,
      };
    });
  });
}

function cargoMutant(name: string, outcome: string): Mutant {
  const [, path, place, change] = START.exec(name) ?? [];
  if (path === undefined || place === undefined || change === undefined) {
    throw new Error(`no name of a mutant: ${name}`);
  }
  return { id: name, path, place, change, outcome };
}

function read(file: string): Mutant[] {
  const report: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (Array.isArray(report)) {
    return (report as { name: string }[]).map(({ name }) => cargoMutant(name, LISTED));
  }
  if (typeof report === 'object' && report !== null && 'files' in report) {
    return strykerMutants(report as StrykerReport);
  }
  if (typeof report === 'object' && report !== null && 'outcomes' in report) {
    return (report as CargoReport).outcomes.flatMap(({ scenario, summary }) =>
      typeof scenario === 'string'
        ? []
        : Object.values(scenario).map(({ name }) => cargoMutant(name, summary)),
    );
  }
  throw new Error(`${file} is a report of neither tool`);
}

/** Each mutant of `files`, by its {@link Mutant.id}, as each of the files holds it. */
function mutantsOf(files: string[]): Map<string, Mutant[]> {
  const held = new Map<string, Mutant[]>();
  for (const file of new Set(files.map((name) => realpathSync(name)))) {
    for (const mutant of read(file)) held.set(mutant.id, [...(held.get(mutant.id) ?? []), mutant]);
  }
  return held;
}

/** The one mutant that `reports` hold, with its last outcome, or none where it needs no row. */
function needing(reports: Mutant[]): Mutant[] {
  const made = reports.filter(({ outcome }) => outcome !== LISTED);
  const settled = made.some(({ outcome }) => SETTLED.includes(outcome));
  const outlasted = made.filter(({ outcome }) => outcome === TIMEOUT).length;
  if (settled || outlasted > 1) return [];
  return (made.length > 0 ? made : reports).slice(-1);
}

interface Row {
  path: string;
  place: string;
  rest: string;
}

/** The lines of `text` that start as a row does. */
function rowsOf(text: string): Row[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const [, path, place, rest] = START.exec(line.startsWith('- ') ? line.slice(2) : '') ?? [];
    return path === undefined || place === undefined || rest === undefined ? [] : [{ path, place, rest }];
  });
}

/** Whether `answer`, what a row holds after its mutant, has each part that its first asks for. */
function isWhole(answer: string): boolean {
  const [, says = '', why = '', shows = ''] = answer.split(/ \|(?= |$)/).map((part) => part.trim());
  return says === 'look' || (why !== '' && (says === 'no' || (says === 'yes' && shows !== '')));
}

const files = process.argv.slice(2);
if (files.length === 0) throw new Error('name the reports of the run');
const mutants = mutantsOf(files);
const inOrder = new Intl.Collator('en', { numeric: true });
const open = [...mutants.values()]
  .flatMap(needing)
  .sort((a, b) => inOrder.compare(`${a.path} ${a.place}`, `${b.path} ${b.place}`));
const rows = rowsOf(readFileSync(0, 'utf8'));
const lists = new Map<string, string[]>();
const list = (name: string, line: string) => lists.set(name, [...(lists.get(name) ?? []), line]);

/** Takes the row of `mutant` out of `rows`, one of its own place where `here`. */
function take({ path, place, change }: Mutant, here: boolean): Row | undefined {
  const found = rows.findIndex(
    (row) =>
      row.path === path &&
      (row.place === place || !here) &&
      (row.rest === change || row.rest.startsWith(`${change} |`)),
  );
  return found === -1 ? undefined : rows.splice(found, 1)[0];
}

const own = open.map((mutant) => take(mutant, true));
let left = 0;
open.forEach((mutant, at) => {
  const line = `- ${mutant.path} ${mutant.place} ${mutant.change}`;
  const row = own[at] ?? take(mutant, false);
  if (row !== undefined && mutant.outcome !== LISTED && isWhole(row.rest.slice(mutant.change.length))) {
    if (own[at] === undefined) list('With the row of another place', `${line}, by that of ${row.place}`);
    return;
  }
  left += 1;
  if (mutant.outcome === LISTED) list('Never made', line);
  else list(row === undefined ? `Without a row, ${mutant.outcome}` : 'With a row that lacks a part', line);
});

process.stdout.write(`${mutants.size} mutants, ${open.length} that need a row, ${left} unanswered\n`);
for (const [name, found] of lists) process.stdout.write(`\n${name}:\n${found.join('\n')}\n`);
process.exitCode = left === 0 ? 0 : 1;
