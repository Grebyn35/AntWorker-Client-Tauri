// The client's components on the page where the comparison with the kit draws a preview, under
// the names by which the preview's script reads the kit's: `window.BeautifulUI`, beside
// `window.React` and `window.ReactDOM`.

import * as React from 'react';
import * as ReactDom from 'react-dom';
import * as ReactDomClient from 'react-dom/client';
import * as components from '../../src/components';
import './ours.css';

/**
 * A component that the client lacks, under the kit's name `name`: drawing it fails with the
 * name, and so does drawing a part of it, such as `ListBox.Item`, which a preview may read
 * before it draws anything.
 */
function missing(name: string): () => never {
  const component = (): never => {
    throw new Error(`the client has no component ${name}`);
  };
  return new Proxy(component, {
    get: (held, key) =>
      typeof key === 'string' && /^[A-Z]/.test(key) ? missing(`${name}.${key}`) : Reflect.get(held, key),
  });
}

const kit = new Proxy(
  { ...components },
  {
    get: (held, key) =>
      typeof key === 'string' && /^[A-Z]/.test(key) && !(key in held) ? missing(key) : Reflect.get(held, key),
  },
);

// biome-ignore lint/style/useNamingConvention: the names that the previews' scripts read.
Object.assign(window, { React, ReactDOM: { ...ReactDom, ...ReactDomClient }, BeautifulUI: kit });
