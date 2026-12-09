// React on the page of the kit's compiled script, which reads it from `window`, as the script of
// a preview does: `React`, and `ReactDOM` with the functions of `react-dom` and of its client.

import * as React from 'react';
import * as ReactDom from 'react-dom';
import * as ReactDomClient from 'react-dom/client';

// biome-ignore lint/style/useNamingConvention: the names that the kit's scripts read.
Object.assign(window, { React, ReactDOM: { ...ReactDom, ...ReactDomClient } });
