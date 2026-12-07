import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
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

/** Puts the product's name where the window's page names it. */
function pageTitle(): Plugin {
  return {
    name: 'page-title',
    transformIndexHtml: (html) => html.replace('%PRODUCT_NAME%', productName()),
  };
}

export default defineConfig({
  plugins: [pageTitle()],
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
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
  },
});
