// What the list says of the client that made the request which an entry records: its address, and the program
// and the system that its `User-Agent` names, where it names one that a person knows.

import type { EntryClient } from '../contract';
import { say } from './words';

/**
 * The programs that a `User-Agent` names by a word of theirs, each before those whose word it holds too: a
 * browser that is built from Chromium names Chrome, and each names Safari. The first is this app, and each
 * other that says so in the same place, whatever its product's name is (SHELL-153). The others, and the
 * systems, show by the names that their makers gave them, which are the same in every language.
 */
const PROGRAMS: readonly (readonly [RegExp, string])[] = [
  [/ \(Desktop; /, say.desktopApp],
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\bOPR\//, 'Opera'],
  [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
  [/\b(?:Chrome|CriOS)\//, 'Chrome'],
  [/\bVersion\/[\d.]+ .*\bSafari\//, 'Safari'],
];

/** The systems, each before those whose word it holds too: Android names Linux, and an iPhone Mac OS X. */
const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/\bAndroid\b/, 'Android'],
  [/\b(?:iPhone|iPad)\b/, 'iOS'],
  [/\bWindows\b/, 'Windows'],
  [/\bMac OS X\b|\bmacOS\b/, 'macOS'],
  [/\bLinux\b/, 'Linux'],
];

/** What stands in the `User-Agent` of this app, and of each other that says so, before the name of its system. */
const OF_AN_APP = ' (Desktop; ';

/** The name that the first pattern of `known` that `agent` matches has, or `null` where it matches none. */
function named(known: readonly (readonly [RegExp, string])[], agent: string): string | null {
  return known.find(([pattern]) => pattern.test(agent))?.[1] ?? null;
}

/**
 * What the list shows of `client`: its address, with the program and the system that its `User-Agent` names,
 * or the one of the two that it names, as `203.0.113.7 · Chrome, Windows`, and the address alone where it
 * names neither, or the request sent none.
 */
export function clientOf({ ip, user_agent: agent }: EntryClient): string {
  const program = agent === null ? null : named(PROGRAMS, agent);
  // An app's stands in its comment alone: its product's name may hold the word of another.
  const system = agent === null ? null : named(SYSTEMS, agent.slice(Math.max(agent.indexOf(OF_AN_APP), 0)));
  if (program !== null && system !== null) {
    return say.beside(ip, say.onSystem(program, system));
  }
  const one = program ?? system;
  return one === null ? ip : say.beside(ip, one);
}
