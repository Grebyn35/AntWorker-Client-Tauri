// The window's composition file, `src/main.ts`, started in a window test, as the app's page
// starts it.

import { vi } from 'vitest';
import type { formatDate } from '../../src/components';

/**
 * Starts the window's composition file anew, in a page that holds the element that it draws the
 * app in, on the stand-in for the shell that the test made, and gives the `formatDate` that it
 * draws the window with.
 */
export async function startTheWindow(): Promise<typeof formatDate> {
  const app = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);
  vi.resetModules();
  await import('../../src/main');
  const components = await import('../../src/components');
  return components.formatDate;
}
