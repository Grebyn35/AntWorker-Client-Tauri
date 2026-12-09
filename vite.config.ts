import { readdirSync, readFileSync } from 'node:fs';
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

/** The package of `node_modules` that the module `id` is a file of, or `null` for none. */
function packageOf(id: string): string | null {
  const at = id.lastIndexOf('/node_modules/');
  if (at === -1) {
    return null;
  }
  const parts = id.slice(at + '/node_modules/'.length).split('/');
  return parts[0]?.startsWith('@') ? `${parts[0]}/${parts[1]}` : (parts[0] ?? null);
}

/**
 * Whether the folder `path` holds a file of a license's text: one whose name starts with
 * `LICENSE`, `LICENCE`, `COPYING` or `NOTICE`, in any case, as `xtask/src/notices.rs` reads them.
 */
function holdsLicenseText(path: string): boolean {
  return readdirSync(path).some((name) => /^(licen[cs]e|copying|notice)/i.test(name));
}

/**
 * The packages whose license text the installed app carries, by their names: those that
 * `package-lock.json` doesn't mark `"dev": true` and whose folder holds a file of a license's text.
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
    const name = packageOf(`/${path}`);
    if (name !== null && !dev && holdsLicenseText(path)) {
      noticed.add(name);
    }
  }
  return noticed;
}

/**
 * Fails the build where the window's bundle holds code that the installed app carries no notice
 * of (CODE-12): the bundle's modules may be the window's own files, its page and the files under
 * `src/`, and the files of the packages of `noticedPackages`, and nothing else, such as a module
 * that a tool of the build puts in.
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
      const unnoticed = Object.values(bundle)
        .flatMap((output) => (output.type === 'chunk' ? output.moduleIds : []))
        .filter((id) => {
          const name = packageOf(id);
          return name === null ? id !== page && !id.startsWith(own) : !noticed.has(name);
        });
      if (unnoticed.length > 0) {
        this.error(
          `the window's bundle holds code whose license text the app doesn't carry (CODE-12): ${JSON.stringify(unnoticed)}`,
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
  plugins: [tailwindcss(), pageTitle(), noticedCodeOnly()],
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
  },
  test: {
    environment: 'jsdom',
    // The device's time zone, which a date and a time are written in, is one that every machine
    // that runs the tests has (TEST-05).
    // biome-ignore lint/style/useNamingConvention: the name of the variable that sets the time zone.
    env: { TZ: 'UTC' },
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
