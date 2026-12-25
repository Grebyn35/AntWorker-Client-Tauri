import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { normalizePath, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** The product's name, from the one place that holds it (ARCH-14). */
function productName(): string {
  const settings: unknown = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  if (typeof settings === 'object' && settings !== null && 'productName' in settings) {
    const name = settings.productName;
    if (typeof name === 'string' && name !== '') {
      return name;
    }
  }
  throw new Error('src-tauri/tauri.conf.json gives no productName');
}

/**
 * The folder of the package that the module `id` is a file of, as `package-lock.json` names it,
 * such as `node_modules/a/node_modules/@b/c`, where `id` is under the folder `node_modules` of
 * `here`, the repository's, and `null` otherwise.
 */
function packageFolderOf(id: string, here: string): string | null {
  if (!id.startsWith(`${here}/node_modules/`)) {
    return null;
  }
  const parts = id.slice(here.length + 1).split('/');
  const folder: string[] = [];
  let at = 0;
  while (parts[at] === 'node_modules') {
    const length = parts[at + 1]?.startsWith('@') ? 2 : 1;
    folder.push(...parts.slice(at, at + 1 + length));
    at += 1 + length;
  }
  return folder.join('/');
}

/**
 * Whether the folder `path` holds a file of a license's text: one whose name starts with
 * `LICENSE`, `LICENCE`, `COPYING` or `NOTICE`, in any case, as `xtask/src/notices.rs` reads them.
 */
function holdsLicenseText(path: string): boolean {
  return readdirSync(path).some((name) => /^(licen[cs]e|copying|notice)/i.test(name));
}

/**
 * The packages whose license text the installed app carries, by their folders, as
 * `package-lock.json` names them: those that it doesn't mark `"dev": true` and whose folder holds a
 * file of a license's text.
 */
function noticedPackages(): Set<string> {
  const lock: unknown = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  const held = typeof lock === 'object' && lock !== null && 'packages' in lock ? lock.packages : null;
  if (typeof held !== 'object' || held === null) {
    throw new Error('package-lock.json holds no packages');
  }
  const noticed = new Set<string>();
  for (const [path, entry] of Object.entries(held)) {
    const dev = typeof entry === 'object' && entry !== null && 'dev' in entry && entry.dev === true;
    if (path.startsWith('node_modules/') && !dev && holdsLicenseText(path)) {
      noticed.add(path);
    }
  }
  return noticed;
}

/**
 * The list of the parts of others that a package of the build puts into the window's bundle by
 * itself, whose license texts the installed app carries: `xtask/src/notices/bundled.rs` says
 * what each part of it holds.
 */
const BUNDLED = 'xtask/src/notices/bundled/parts.json';

/** The `module` of each part of `BUNDLED`, a text that is not empty. */
function bundledModules(): string[] {
  const list: unknown = JSON.parse(readFileSync(BUNDLED, 'utf8'));
  if (!Array.isArray(list)) {
    throw new Error(`${BUNDLED} is no array`);
  }
  return list.map((part: unknown, index) => {
    const module = typeof part === 'object' && part !== null && 'module' in part ? part.module : null;
    if (typeof module !== 'string' || module === '') {
      throw new Error(`part ${index} of ${BUNDLED} has no text \`module\``);
    }
    return module;
  });
}

/**
 * Fails the build where the window's bundle holds code that the installed app carries no notice
 * of (CODE-12): the bundle's modules may be the window's own files, its page and the files under
 * `src/`, the files of the packages of `noticedPackages`, each in its own folder, so that a copy
 * of a package that the lock marks `"dev": true` is none of them where another copy of it is, and
 * a module whose name is `\0` followed by a text that starts with the `module` of a part of
 * `BUNDLED`, and nothing else, such as another module that a tool of the build puts in, or a file
 * of a folder `node_modules` outside the repository's.
 */
function noticedCodeOnly(): Plugin {
  return {
    name: 'noticed-code-only',
    apply: 'build',
    generateBundle(_options, bundle) {
      // The bundle names its modules with `/` between the parts of a path, on Windows too.
      const here = normalizePath(process.cwd());
      const page = `${here}/index.html`;
      const own = `${here}/src/`;
      const noticed = noticedPackages();
      const modules = bundledModules();
      const unnoticed = Object.values(bundle)
        .flatMap((output) => (output.type === 'chunk' ? output.moduleIds : []))
        .filter((id) => {
          const folder = packageFolderOf(id, here);
          if (folder !== null) {
            return !noticed.has(folder);
          }
          return (
            id !== page && !id.startsWith(own) && !modules.some((module) => id.startsWith(`\0${module}`))
          );
        });
      if (unnoticed.length > 0) {
        this.error(
          `the window's bundle holds code whose license text the app doesn't carry (CODE-12): ${JSON.stringify(unnoticed)}`,
        );
      }
    },
  };
}

/** The module of HeroUI's own icons, which each of HeroUI's parts imports by a path from its own directory. */
const HEROUI_ICONS = 'node_modules/@heroui/react/dist/components/icons.js';

/** The module of the kit's icons, which the build puts in the place of `HEROUI_ICONS`. */
const KIT_ICONS = 'src/components/heroui-icons.tsx';

/**
 * At the start of a line, `export`, any whitespace, `{`, the list that `exportedNames` reads, of
 * ASCII letters, digits, `_`, `$`, commas and whitespace, and `}`.
 */
const LISTED = /^export\s*\{([\w$\s,]*)\}/gm;

/**
 * At the start of a line, `export`, `const` and the name that `exportedNames` reads, of ASCII
 * letters, digits, `_` and `$`, with whitespace between them, `=` after any whitespace, and then a
 * text that holds no `,`, no `;` and no line feed, up to a `;` that ends the line.
 */
const DECLARED = /^export\s+const\s+([\w$]+)\s*=[^,;\n]*;$/gm;

/**
 * What the text of the module at `path` exports, as the check reads it. `names` holds, of each
 * match of `LISTED`, each part of its list between commas, from after its last `as` that has
 * whitespace on each side, without the whitespace around it, where that is not empty, and the
 * name of each match of `DECLARED`. `unread` holds each `export` and each `exports` of the text
 * beside which stands no ASCII letter, digit or `_`, in a comment or a string too, but the `export`
 * that starts a match of `LISTED` or `DECLARED`, each with what follows it up to the end of its
 * line, of 40 characters at most in all.
 */
function exportedNames(path: string): { names: Set<string>; unread: string[] } {
  const text = readFileSync(path, 'utf8');
  const listed = [...text.matchAll(LISTED)];
  const declared = [...text.matchAll(DECLARED)];
  const names = [
    ...listed
      .flatMap((list) => list[1]?.split(',') ?? [])
      .map(
        (name) =>
          name
            .split(/\sas\s/)
            .pop()
            ?.trim() ?? '',
      ),
    ...declared.map((name) => name[1] ?? ''),
  ].filter((name) => name !== '');
  const read = new Set([...listed, ...declared].map((found) => found.index));
  const unread = [...text.matchAll(/\bexports?\b/g)]
    .filter((word) => !read.has(word.index))
    .map((word) => text.slice(word.index, word.index + 40).split(/[\n\r\u2028\u2029]/, 1)[0] ?? '');
  return { names: new Set(names), unread };
}

/**
 * Puts `KIT_ICONS` in the place of `HEROUI_ICONS`, so that HeroUI's parts draw the kit's icons
 * (ADR-0028). The build fails where `HEROUI_ICONS` is not there, as after an update of HeroUI
 * that moved it, where the `unread` that `exportedNames` gives either module holds a text, which
 * the failure names, and otherwise where the `names` that it gives `HEROUI_ICONS` hold one that
 * those that it gives `KIT_ICONS` don't.
 */
export function kitIcons(): Plugin {
  return {
    name: 'kit-icons',
    enforce: 'pre',
    buildStart() {
      if (!existsSync(HEROUI_ICONS)) {
        this.error(`HeroUI's icons are not at ${HEROUI_ICONS}, where ${KIT_ICONS} takes their place`);
      }
      const heroUis = exportedNames(HEROUI_ICONS);
      const ours = exportedNames(KIT_ICONS);
      const unread = [
        ...heroUis.unread.map((form) => `${HEROUI_ICONS}: ${form}`),
        ...ours.unread.map((form) => `${KIT_ICONS}: ${form}`),
      ];
      if (unread.length > 0) {
        this.error(
          `the icons' modules hold exports in a form that the check doesn't read: ${unread.join('; ')}`,
        );
      }
      const lacking = [...heroUis.names].filter((name) => !ours.names.has(name));
      if (lacking.length > 0) {
        this.error(`${KIT_ICONS} lacks icons that HeroUI's parts draw: ${lacking.join(', ')}`);
      }
    },
    resolveId(source, importer) {
      const fromHeroUi =
        importer !== undefined &&
        normalizePath(importer).includes('/node_modules/@heroui/react/dist/components/');
      // The module's name has `/` between the parts of its path, on Windows too, as the names
      // that the build gives the other modules have.
      return source === '../icons.js' && fromHeroUi ? normalizePath(resolve(KIT_ICONS)) : null;
    },
  };
}

/** The directories of HeroUI's code, which gives its parts their classes and their `data-slot`. */
const HEROUI_CODE = ['node_modules/@heroui/styles/dist', 'node_modules/@heroui/react/dist'];

/** The directory of the stylesheets of the components, which style HeroUI's parts by those names. */
const PART_STYLES = 'src/components/css';

/** The text of each file under `directory` whose name ends with `.js`. */
function scriptsUnder(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'));
}

/**
 * A selector of an attribute that compares `data-slot`'s value: `[data-slot`, in any case, as a
 * selector reads an attribute's name in any case, how it compares it (`=`, `~=`, `|=`, `^=`, `$=`
 * or `*=`), the value, between double quotes, between single quotes or bare, and `]`, with no flag
 * of case, and with spaces between them or none.
 */
const SLOT_SELECTOR =
  /\[\s*data-slot\s*([~|^$*]?=)\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(-?[A-Za-z_][\w-]*))\s*\]/gi;

/**
 * The names that the stylesheet `text` styles HeroUI's parts by, outside its comments and the
 * addresses of `url()`: each class, outside its strings of either quote, the names that its
 * `@layer` rules give, from `@layer`, in any case, to the first `{` or `;` after it, and the
 * layers that its `layer()` of `@import` names, as a `.` and an ASCII letter followed by ASCII
 * letters, digits, `_` and `-` and by no `\`, and each value of `data-slot` that a selector of
 * `SLOT_SELECTOR` compares, with how it compares it. `unread` holds each `data-slot`, in any case,
 * or with its `-` escaped, that the text names otherwise, but in `[data-slot]`, which compares no
 * value, and `unreadClasses` each selector of the attribute `class` that compares a value, each
 * `.` followed by `_`, `-`, `\` or a character past ASCII, and each class of the form above that
 * a `\` follows, each of which names a class in a form that this doesn't read.
 */
function partNames(text: string): {
  classes: string[];
  slots: [string, string][];
  unread: string[];
  unreadClasses: string[];
} {
  const bare = text.replaceAll(/\/\*[\s\S]*?\*\//g, '').replaceAll(/url\([^)]*\)/g, '');
  const slots = [...bare.matchAll(SLOT_SELECTOR)].map((found): [string, string] => [
    found[1] ?? '',
    found[2] ?? found[3] ?? found[4] ?? '',
  ]);
  const unread = [
    ...bare
      .replaceAll(SLOT_SELECTOR, '')
      .replaceAll(/\[\s*data-slot\s*\]/gi, '')
      .matchAll(/.{0,20}data(?:-|\\-)slot.{0,20}/gi),
  ].map((found) => found[0].trim());
  const unquoted = bare
    .replaceAll(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '')
    .replaceAll(/@layer[^;{]*/gi, '')
    .replaceAll(/\blayer\([^)]*\)/gi, '');
  const classes = [...unquoted.matchAll(/\.([A-Za-z][\w-]*)(?![\w\\-])/g)].map((found) => found[1] ?? '');
  const unreadClasses = [
    ...bare.matchAll(/\[\s*class\s*[~|^$*]?=[^\]]*\]/gi),
    ...unquoted.matchAll(/\.(?:[_\\-]|\P{ASCII})[^\s{,]*|\.[A-Za-z][\w-]*\\[^\s{,]*/gu),
  ].map((found) => found[0]);
  return { classes, slots, unread, unreadClasses };
}

/**
 * Whether a value of `data-slot` that HeroUI's code gives its parts, as `known` holds them by its
 * words, is one that a selector that compares the value `value` as `compared` matches.
 */
function slotHeld(compared: string, value: string, words: Set<string>, known: string[]): boolean {
  switch (compared) {
    case '^=':
      return known.some((word) => word.startsWith(value));
    case '$=':
      return known.some((word) => word.endsWith(value));
    case '*=':
      return known.some((word) => word.includes(value));
    case '|=':
      return words.has(value) || known.some((word) => word.startsWith(`${value}-`));
    default:
      return words.has(value);
  }
}

/**
 * Fails the build where a stylesheet of `PART_STYLES` names a class that no word of the code of
 * `HEROUI_CODE` is, or a value of `data-slot` that no such word is, or, for `^=`, `$=` and `*=`,
 * starts with, ends with or holds, and for `|=` is or starts with followed by `-`, as after an update of
 * HeroUI that renamed a part, whose rules would then style nothing. It fails, too, on each form of
 * `data-slot` or of a class that `partNames` gives as one that it doesn't read.
 */
export function heroUiNames(): Plugin {
  return {
    name: 'hero-ui-names',
    buildStart() {
      const words = new Set(HEROUI_CODE.flatMap(scriptsUnder).flatMap((code) => code.match(/[\w-]+/g) ?? []));
      const known = [...words];
      const unknown = readdirSync(PART_STYLES)
        .filter((name) => name.endsWith('.css'))
        .flatMap((name) => {
          const { classes, slots, unread, unreadClasses } = partNames(
            readFileSync(join(PART_STYLES, name), 'utf8'),
          );
          const missing = [
            ...classes.filter((part) => !words.has(part)).map((part) => `.${part}`),
            ...slots
              .filter(([compared, value]) => !slotHeld(compared, value, words, known))
              .map(([compared, value]) => `[data-slot${compared}"${value}"]`),
            ...unread.map((form) => `data-slot in a form that the check doesn't read: ${form}`),
            ...unreadClasses.map((form) => `a class in a form that the check doesn't read: ${form}`),
          ];
          return [...new Set(missing)].map((part) => `${name}: ${part}`);
        });
      if (unknown.length > 0) {
        this.error(
          `the components' stylesheets name parts that HeroUI's code doesn't: ${unknown.join('; ')}`,
        );
      }
    },
  };
}

/**
 * Fails the window's build where a stylesheet of its bundle holds the text `data:`, in any case:
 * the content policy's `img-src`, of `'self'` and `blob:`, and its `font-src`, of `'self'` (SEC-03), refuse a `data:` URL,
 * which a stylesheet can name in `url()` and in `image-set()` alike. A stylesheet of the window holds the text nowhere else.
 */
function ownFilesOnly(): Plugin {
  return {
    name: 'own-files-only',
    generateBundle(_options, bundle) {
      const inlined = Object.values(bundle)
        .filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
        .filter((file) => file.type === 'asset' && /data:/i.test(String(file.source)))
        .map((file) => file.fileName);
      if (inlined.length > 0) {
        this.error(
          `the window's stylesheets name a data: URL, which the content policy refuses (SEC-03): ${inlined.join(', ')}`,
        );
      }
    },
  };
}

/**
 * The modules of the window's bundle that may hold code which writes a style element, by their paths
 * from the repository's folder, each of which writes none in the window's page: React's, which draws
 * the one that a component gives, as none of the window's does, React Aria's and input-otp's, where
 * the page holds an element of the ID that `index.html` gives, and React Aria's for iOS and iPadOS.
 */
const STYLE_WRITERS: ReadonlySet<string> = new Set([
  'node_modules/react-dom/cjs/react-dom-client.production.js',
  'node_modules/react-aria/dist/private/interactions/usePress.mjs',
  'node_modules/input-otp/dist/index.mjs',
  'node_modules/react-aria/dist/private/overlays/usePreventScroll.mjs',
]);

/**
 * A call that makes a style element, or that draws one in React: `createElement`, `jsx`, `jsxs` or
 * `jsxDEV`, then `(`, with a `)` before it or none, and `style`, in any case, between quotes of one
 * kind, with whitespace between them or none.
 */
const MAKES_STYLE = /\b(?:createElement|jsxs?|jsxDEV)\s*\)?\s*\(\s*(["'`])style\1/i;

/**
 * Fails the window's build where a module of its bundle that `STYLE_WRITERS` doesn't name holds a
 * match of `MAKES_STYLE`: the installed app's content policy refuses a style element that code
 * writes into the page (SEC-03), and the development server's lets it in, so its rules would show
 * in the app that `just dev` runs alone (ADR-0067).
 */
function noWrittenStyles(): Plugin {
  return {
    name: 'no-written-styles',
    apply: 'build',
    generateBundle(_options, bundle) {
      const here = normalizePath(process.cwd());
      const writers = Object.values(bundle)
        .flatMap((output) => (output.type === 'chunk' ? Object.entries(output.modules) : []))
        .filter(([, module]) => MAKES_STYLE.test(module.code ?? ''))
        .map(([id]) => (id.startsWith(`${here}/`) ? id.slice(here.length + 1) : id))
        .filter((id) => !STYLE_WRITERS.has(id));
      if (writers.length > 0) {
        this.error(
          `the window's bundle holds modules that write a style element, which the content policy refuses (SEC-03): ${writers.join(', ')}`,
        );
      }
    },
  };
}

/** Puts the product's name where the window's page names it. */
function pageTitle(): Plugin {
  return {
    name: 'page-title',
    transformIndexHtml: (html) => html.replace('%PRODUCT_NAME%', productName()),
  };
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    kitIcons(),
    heroUiNames(),
    pageTitle(),
    noticedCodeOnly(),
    ownFilesOnly(),
    noWrittenStyles(),
  ],
  // The Tauri command line reads the build's own output, so Vite leaves the terminal as it is.
  clearScreen: false,
  server: {
    // The port that the shell's settings name as the development server's.
    port: 1420,
    strictPort: true,
  },
  build: {
    // What the oldest webview that the app runs in takes: WebView2 on Windows, WebKit elsewhere.
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari13',
    // The bundle is one module, which preloads none, so Vite's code that would preload others in
    // an older webview stays out of it (CODE-12).
    modulePreload: { polyfill: false },
    // A picture or a typeface that a stylesheet names stays a file of the app's own, and is never
    // written into the stylesheet as a `data:` URL, which the content policy refuses (SEC-03).
    assetsInlineLimit: 0,
    rolldownOptions: {
      // The bundler warns of each module that starts with the directive `"use client"`, as
      // HeroUI's and iconoir's do, that the bundle doesn't keep it. The directive marks code for a
      // client where a server draws React too, and the window's React runs in the window alone, so
      // the build leaves those warnings out, and passes every other log on.
      onLog(level, log, handler) {
        if (log.code === 'MODULE_LEVEL_DIRECTIVE' && log.message.includes('"use client"')) {
          return;
        }
        handler(level, log);
      },
    },
  },
  test: {
    environment: 'jsdom',
    // The device's time zone, which a date and a time are written in, is one that every machine
    // that runs the tests has (TEST-05).
    // biome-ignore lint/style/useNamingConvention: the name of the variable that sets the time zone.
    env: { TZ: 'UTC' },
    include: ['src/**/*.test.{ts,tsx}'],
    // The tests of a file run in another order each time, so that one that needs an earlier one
    // fails (TEST-05). The run prints the seed of its order, which `--sequence.seed` takes.
    sequence: { shuffle: { tests: true } },
    // The bound of a test (TEST-05). On a slow machine, a test that reads the window's whole code,
    // draws a large picture or types in several fields can take longer than vitest's own 5 seconds,
    // and vitest leaves a test's code running past its bound, on the page of the next test.
    testTimeout: 30_000,
    restoreMocks: true,
    // HeroUI's modules go through the build's plugins, as the window's build takes them, so that
    // `kitIcons` puts the kit's icons in the place of HeroUI's own in the window tests too.
    server: { deps: { inline: [/@heroui\/react/] } },
  },
});
