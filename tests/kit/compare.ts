// The comparison of the client's components with the kit's previews of them (ADR-0003), which
// `just kit-check` runs. It reads the kit's files in `design/kit/` and nothing else of
// `design/`, and the plan's last step deletes it with this directory.
//
// For each component that `src/components/index.ts` gives under a name that the kit has a
// preview of, `design/kit/components/<Name>/preview.html`, it draws that preview's script twice in
// a browser: once on the kit's compiled script and stylesheet, and once on the client's
// components and stylesheet in their place. It does so in the light and the dark theme, and for
// each state below takes a picture of both pages, and fails where two pictures differ in a pixel.
// The states are the preview as it is drawn, each stop that Tab reaches, and each control that
// opens something, pressed. A preview whose walk of Tab reaches `mostStops` stops without ending
// fails, since the stops after it would go uncompared. A pair that differs is written to `target/kit-compare/`. A part that a
// preview draws beside its component and that the client doesn't build, which `plainParts` lists,
// is plain text on both pages, and a preview that draws another such part fails with its name.
// What the client draws where a board asks for it and the kit draws nothing, which `boardsOnly`
// lists, is hidden on the client's page of that preview. The template's changes to the kit's
// look, `src/components/css/changes.css`, are given to the kit's page too, and so is the client's
// order of the sidebar's footer on the rail (`railFooterAsTheClients`).

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { type Browser, type BrowserContext, chromium, type Page } from 'playwright-core';
import { build, type Rolldown } from 'vite';
import { heroUiNames, kitIcons } from '../../vite.config.ts';

const kitFiles = join('design', 'kit');
// The template's changes to the kit's look, which the client's stylesheet holds last.
const ownersChanges = join('src', 'components', 'css', 'changes.css');
const differences = join('target', 'kit-compare');
const origin = 'http://kit.test';
// The most stops of Tab that the comparison walks in one preview.
const mostStops = 40;
// The parts that a preview draws beside its component, which no board uses, so that the client
// doesn't build them: the QR code's preview writes its key with `Typography`.
const plainParts = ['Typography'];
// What the client draws in a preview where a board asks for it and the kit draws nothing, hidden
// on the client's page of that preview alone: the tooltips of the sidebar's controls that show no
// words (`Desk-02-Keyboard.dc.html`), where the kit's sidebar has none. Its tests prove them.
const boardsOnly: ReadonlyMap<string, string> = new Map([['Sidebar', '.tooltip']]);

type Theme = 'light' | 'dark';
type Side = 'kit' | 'ours';

/** The pages' scripts and stylesheets, by the path from the origin that they are served at. */
interface Built {
  readonly files: Map<string, Uint8Array | string>;
  /** The script of the client's components, `tests/kit/ours.tsx`, and its stylesheets. */
  readonly ours: string;
  readonly oursStyles: readonly string[];
  /** The script that gives the kit's page React, `tests/kit/react.ts`. */
  readonly react: string;
}

/** Builds the two pages' scripts with Vite, as the window's build does, into memory. */
async function buildPages(): Promise<Built> {
  const output = await build({
    configFile: false,
    logLevel: 'warn',
    plugins: [tailwindcss(), kitIcons(), heroUiNames()],
    build: {
      write: false,
      target: 'esnext',
      minify: false,
      modulePreload: false,
      // As the window's build does, a picture that a stylesheet names stays a file of its own.
      assetsInlineLimit: 0,
      rolldownOptions: {
        input: { ours: 'tests/kit/ours.tsx', react: 'tests/kit/react.ts' },
        // The packages' modules that start with "use client", a word for a server that a page for
        // the browser has no use for, would each print a warning that the bundle drops it.
        onLog: (level, log, handle) => {
          if (log.code !== 'MODULE_LEVEL_DIRECTIVE') {
            handle(level, log);
          }
        },
      },
    },
  });
  const outputs = (Array.isArray(output) ? output : [output]) as Rolldown.RolldownOutput[];
  const files = new Map<string, Uint8Array | string>();
  const entries = new Map<string, string>();
  const styles: string[] = [];
  for (const file of outputs.flatMap((one) => one.output)) {
    files.set(`/${file.fileName}`, file.type === 'chunk' ? file.code : file.source);
    if (file.type === 'chunk' && file.isEntry) {
      entries.set(file.name, `/${file.fileName}`);
    } else if (file.type === 'asset' && file.fileName.endsWith('.css')) {
      styles.push(`/${file.fileName}`);
    }
  }
  const ours = entries.get('ours');
  const react = entries.get('react');
  if (ours === undefined || react === undefined) {
    throw new Error(`the build gave no script for each page: ${JSON.stringify([...entries])}`);
  }
  return { files, ours, oursStyles: styles, react };
}

const types: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** Serves the built files, and the kit's under `/kit/`, at the origin, to every page of `context`. */
async function serve(context: BrowserContext, built: Built): Promise<void> {
  await context.route(`${origin}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/page.html') {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' });
    }
    if (path === '/changes.css') {
      return route.fulfill({ contentType: 'text/css', body: readFileSync(ownersChanges) });
    }
    const body = path.startsWith('/kit/')
      ? readKit(path.slice('/kit/'.length))
      : (built.files.get(path) ?? null);
    if (body === null) {
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({
      contentType: types[extname(path)] ?? 'application/octet-stream',
      body: typeof body === 'string' ? body : Buffer.from(body),
    });
  });
}

/** The file of the kit at `path` under `design/kit/`, or `null` where there is none. */
function readKit(path: string): Buffer | null {
  const file = join(kitFiles, ...path.split('/'));
  return path.split('/').includes('..') || !existsSync(file) ? null : readFileSync(file);
}

/** The script of the kit's preview of `name`, which draws the preview into `#root`. */
function previewScript(name: string): string {
  const page = readFileSync(join(kitFiles, 'components', name, 'preview.html'), 'utf8');
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const script = scripts[0]?.[1];
  if (scripts.length !== 1 || script === undefined) {
    throw new Error(`the kit's preview of ${name} holds ${scripts.length} scripts, where one was read`);
  }
  return script;
}

/** What a page logged that shows it failed: an error thrown, or a preview's part that failed. */
function failures(page: Page): string[] {
  const found: string[] = [];
  page.on('pageerror', (error) => found.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      found.push(message.text());
    }
  });
  return found;
}

/** Opens the preview of `name` on the `side`'s components, in `theme`. */
async function open(context: BrowserContext, built: Built, side: Side, preview: Preview): Promise<Opened> {
  const page = await context.newPage();
  const failed = failures(page);
  await page.goto(`${origin}/page.html`);
  await page.evaluate((theme) => {
    document.documentElement.dataset.theme = theme;
  }, preview.theme);
  // The pictures compare where a state rests, so neither page has transitions: a picture taken
  // while a transition runs, such as that of the color of the ring that keyboard focus shows,
  // holds a shade between two states.
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
  if (side === 'kit') {
    await page.addStyleTag({ url: '/kit/components/bundle.css' });
    await page.addStyleTag({ url: '/changes.css' });
    // The words of the client's filled buttons in the dark theme, which `button.tsx` writes in `canvas`.
    await page.addStyleTag({
      content: '[data-theme="dark"] :is(.bg-accent, .bg-green, .bg-red).text-white { color: var(--canvas); }',
    });
    await page.addScriptTag({ url: built.react, type: 'module' });
    await page.waitForFunction(() => 'ReactDOM' in window);
    await page.addScriptTag({ url: '/kit/components/bundle.js' });
  } else {
    for (const style of built.oursStyles) {
      await page.addStyleTag({ url: style });
    }
    // The frame around a preview, which the kit's stylesheet gives the element that holds it.
    await page.addStyleTag({ content: '.bui-preview { padding: 20px; }' });
    const hidden = boardsOnly.get(preview.name);
    if (hidden !== undefined) {
      await page.addStyleTag({ content: `${hidden} { display: none !important; }` });
    }
    await page.addScriptTag({ url: built.ours, type: 'module' });
    await page.waitForFunction(() => 'BeautifulUI' in window);
  }
  // A part that a preview draws beside its component and that no board uses, which the client
  // doesn't build, is drawn by both pages as the same plain text.
  await page.evaluate((parts) => {
    const kit: unknown = Reflect.get(window, 'BeautifulUI');
    if (typeof kit !== 'object' || kit === null) {
      throw new Error('the page gives no components under the name of the kit');
    }
    for (const part of parts) {
      Reflect.set(kit, part, ({ children }: { children?: unknown }) => children ?? null);
    }
  }, plainParts);
  await page.addScriptTag({ content: preview.script });
  try {
    await page.waitForFunction(() => (document.getElementById('root')?.childElementCount ?? 0) > 0, null, {
      timeout: 10_000,
    });
  } catch {
    throw new Error(
      `the preview of ${preview.name} drew nothing on the ${side}'s page: ${failed.join('; ')}`,
    );
  }
  if (side === 'kit' && preview.name === 'Sidebar') {
    await railFooterAsTheClients(page);
  }
  await settle(page);
  return { page, failed };
}

/**
 * Gives the kit's page the order of the rail's footer that the client draws: on the rail, the
 * client's footer holds the action, which stands above the account, before the account, so that
 * Tab reaches them top to bottom (UI-10), and `sidebar.css` keeps the action where the kit draws
 * it. The kit's footer holds the account first. With the same order and the same rule on the
 * kit's page, the comparison holds every other stop of Tab, and every pixel, to the kit's.
 */
async function railFooterAsTheClients(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const footer of document.querySelectorAll('.sidebar[data-collapsed="true"] .sidebar__footer')) {
      const action = footer.querySelector(':scope > .sidebar__action');
      if (action !== null) {
        footer.prepend(action);
      }
    }
  });
  await page.addStyleTag({
    content: '.sidebar[data-collapsed="true"] .sidebar__footer > .sidebar__action { order: 1; }',
  });
}

/** Waits for the page's typefaces, and for two frames, so that what it draws rests. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let frame = 0; frame < 2; frame += 1) {
      await new Promise((drawn) => requestAnimationFrame(drawn));
    }
  });
}

interface Preview {
  readonly name: string;
  readonly theme: Theme;
  readonly script: string;
}

interface Opened {
  readonly page: Page;
  readonly failed: string[];
}

/** A state that differs, as what the comparison writes and reports of it. */
interface Difference {
  readonly state: string;
  readonly said: string;
}

/** The two pages of one preview, and what differed between them so far. */
class Pair {
  readonly differences: Difference[] = [];
  readonly preview: Preview;
  readonly kit: Opened;
  readonly ours: Opened;
  readonly judge: Page;

  constructor(preview: Preview, kit: Opened, ours: Opened, judge: Page) {
    this.preview = preview;
    this.kit = kit;
    this.ours = ours;
    this.judge = judge;
  }

  /** Takes a picture of both pages in `state`, and keeps a difference between them. */
  async compare(state: string): Promise<void> {
    await settle(this.kit.page);
    await settle(this.ours.page);
    const shot = { fullPage: true, animations: 'disabled', caret: 'hide' } as const;
    const kit = await this.kit.page.screenshot(shot);
    const ours = await this.ours.page.screenshot(shot);
    if (kit.equals(ours)) {
      return;
    }
    const said = await differingPixels(this.judge, kit, ours);
    if (said === null) {
      return;
    }
    const file = `${this.preview.name}-${this.preview.theme}-${state.replaceAll(/[^a-z0-9]+/gi, '-')}`;
    writeFileSync(join(differences, `${file}-kit.png`), kit);
    writeFileSync(join(differences, `${file}-ours.png`), ours);
    this.differences.push({ state, said });
  }

  /** Runs `act` on both pages. */
  async both(act: (page: Page) => Promise<void>): Promise<void> {
    await act(this.kit.page);
    await act(this.ours.page);
  }
}

/**
 * What differs between the pictures `kit` and `ours`, as `judge` draws them: how many pixels, and
 * the box that holds them, or that the sizes differ, or `null` where no pixel differs.
 */
async function differingPixels(judge: Page, kit: Buffer, ours: Buffer): Promise<string | null> {
  return judge.evaluate(
    async ([one, two]) => {
      const pixels = async (png: string): Promise<ImageData> => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const canvas = new OffscreenCanvas(image.width, image.height);
        const drawing = canvas.getContext('2d');
        if (drawing === null) {
          throw new Error('the browser gives no canvas to draw on');
        }
        drawing.drawImage(image, 0, 0);
        return drawing.getImageData(0, 0, image.width, image.height);
      };
      const [a, b] = [await pixels(one), await pixels(two)];
      if (a.width !== b.width || a.height !== b.height) {
        return `the pictures are ${a.width}x${a.height} and ${b.width}x${b.height} pixels`;
      }
      let differing = 0;
      const box = { left: a.width, right: 0, top: a.height, bottom: 0 };
      for (let at = 0; at < a.data.length; at += 4) {
        if ([0, 1, 2, 3].some((channel) => a.data[at + channel] !== b.data[at + channel])) {
          differing += 1;
          const [x, y] = [(at / 4) % a.width, Math.floor(at / 4 / a.width)];
          Object.assign(box, {
            left: Math.min(box.left, x),
            right: Math.max(box.right, x),
            top: Math.min(box.top, y),
            bottom: Math.max(box.bottom, y),
          });
        }
      }
      return differing === 0
        ? null
        : `${differing} pixels differ, from ${box.left},${box.top} to ${box.right},${box.bottom}`;
    },
    [kit.toString('base64'), ours.toString('base64')] as const,
  );
}

/**
 * What holds focus on `page`: its tag, its role and its name, or `null` for the page itself, and
 * whether it is the element that held focus at the walk's first stop.
 */
function focused(page: Page): Promise<{ said: string | null; again: boolean }> {
  return page.evaluate(() => {
    const held = document.activeElement;
    if (held === null || held === document.body) {
      return { said: null, again: false };
    }
    const first: unknown = Reflect.get(window, 'firstStop');
    if (first === undefined) {
      Reflect.set(window, 'firstStop', held);
    }
    const name = held.getAttribute('aria-label') ?? held.textContent?.trim().slice(0, 40) ?? '';
    return {
      said: `${held.tagName.toLowerCase()} ${held.getAttribute('role') ?? ''} "${name}"`,
      again: first === held,
    };
  });
}

/** Compares each stop that Tab reaches, until focus leaves the preview or comes back to the first. */
async function compareStops(pair: Pair): Promise<void> {
  for (let stop = 1; stop <= mostStops; stop += 1) {
    await pair.both((page) => page.keyboard.press('Tab'));
    const kit = await focused(pair.kit.page);
    const ours = await focused(pair.ours.page);
    if (kit.said !== ours.said || kit.again !== ours.again) {
      pair.differences.push({
        state: `Tab stop ${stop}`,
        said: `focus is on ${kit.said} and on ${ours.said}`,
      });
      return;
    }
    if (kit.said === null || kit.again) {
      return;
    }
    await pair.compare(`Tab stop ${stop}`);
  }
  pair.differences.push({
    state: `Tab stop ${mostStops}`,
    said: `the walk of Tab ended not within ${mostStops} stops, so the stops after it went uncompared`,
  });
}

/** Compares each control that opens something, such as a menu or a dialog, pressed, then closed. */
async function compareOpened(pair: Pair): Promise<void> {
  const opener = '#root [aria-haspopup]:not([aria-haspopup="false"])';
  const count = await pair.kit.page.locator(opener).count();
  const ours = await pair.ours.page.locator(opener).count();
  if (count !== ours) {
    pair.differences.push({ state: 'opened', said: `${count} controls open something, and ${ours}` });
    return;
  }
  for (let at = 0; at < count; at += 1) {
    await pair.both((page) => page.locator(opener).nth(at).click());
    await pair.compare(`opened ${at + 1}`);
    await pair.both(async (page) => {
      await page.keyboard.press('Escape');
      await page.mouse.move(0, 0);
    });
  }
}

/** Compares the preview, in its states, on the kit's components and on the client's. */
async function comparePreview(context: BrowserContext, built: Built, judge: Page, preview: Preview) {
  const pair = new Pair(
    preview,
    await open(context, built, 'kit', preview),
    await open(context, built, 'ours', preview),
    judge,
  );
  await pair.compare('as drawn');
  await compareOpened(pair);
  await compareStops(pair);
  for (const [side, opened] of [
    ['the kit', pair.kit],
    ['the client', pair.ours],
  ] as const) {
    if (opened.failed.length > 0) {
      pair.differences.push({ state: 'drawn', said: `on ${side}'s page: ${opened.failed.join('; ')}` });
    }
  }
  await pair.both((page) => page.close());
  return pair.differences;
}

/** The names that the client's components are given under, as the kit's previews read them. */
async function clientNames(context: BrowserContext, built: Built): Promise<string[]> {
  const page = await context.newPage();
  await page.goto(`${origin}/page.html`);
  await page.addScriptTag({ url: built.ours, type: 'module' });
  await page.waitForFunction(() => 'BeautifulUI' in window);
  const names = await page.evaluate(() => {
    const kit: unknown = Reflect.get(window, 'BeautifulUI');
    return typeof kit === 'object' && kit !== null
      ? Object.keys(kit).filter((name) => /^[A-Z]/.test(name))
      : [];
  });
  await page.close();
  return names.sort();
}

async function main(): Promise<void> {
  rmSync(differences, { recursive: true, force: true });
  mkdirSync(differences, { recursive: true });
  const built = await buildPages();
  const browser: Browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width: 960, height: 640 },
      reducedMotion: 'reduce',
      deviceScaleFactor: 1,
    });
    await serve(context, built);
    const judge = await context.newPage();
    const names = await clientNames(context, built);
    const compared = names.filter((name) => existsSync(join(kitFiles, 'components', name, 'preview.html')));
    let failed = 0;
    for (const name of compared) {
      for (const theme of ['light', 'dark'] as const) {
        const found = await comparePreview(context, built, judge, {
          name,
          theme,
          script: previewScript(name),
        });
        for (const difference of found) {
          process.stdout.write(`${name}, ${theme}, ${difference.state}: ${difference.said}\n`);
        }
        failed += found.length;
      }
    }
    const unpreviewed = names.filter((name) => !compared.includes(name));
    process.stdout.write(`compared with the kit's previews: ${compared.join(', ')}\n`);
    process.stdout.write(`with no preview of their own: ${unpreviewed.join(', ') || 'none'}\n`);
    if (failed > 0) {
      throw new Error(`${failed} states differ from the kit's, whose pictures are in ${differences}`);
    }
  } finally {
    await browser.close();
  }
}

await main();
