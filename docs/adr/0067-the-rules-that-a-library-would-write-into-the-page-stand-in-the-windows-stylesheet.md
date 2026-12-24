# ADR-0067: The rules that a library would write into the page stand in the window's stylesheet

## Context

SEC-03 has the installed app's content policy let the window load styles from the app's own files alone. Two of the libraries that the window's parts stand on write a style element into the page as they draw: React Aria, for each part that takes a press, and input-otp, for the field of the code boxes. The policy of the development server lets every such element in, since the server's own code writes the styles that it changes.

Runs of the built app, with WebKitGTK 2.50.4 on Linux, WebView2 158 on Windows and the webview of macOS 15 on Intel's chips, showed both elements in the page with no rule in them, each with a violation of the policy, which the page hears as an event that no code of the window reads. input-otp's rules hide what is selected in the field, which lies over the boxes with the whole code in it. Without them, on Linux and on macOS, the digit that was typed last stood over the first box too, large, and on Windows the tint of the selection did. The policy of the app that `just dev` runs lets the rules in, so it shows neither, and the owner may look at the screens there (ADR-0062).

## Decision

- **The rules stand in the components' stylesheet,** as the rest of the look does (ADR-0014), and the policy stays as it is.
- **The libraries write no element.** Each looks first for an element of its own ID, and writes none where the page holds one, so the page `index.html` holds an empty element of each ID.
- **The build of the window fails where a module of its bundle holds code that writes a style element,** but for the modules that `vite.config.ts` lists with the reason that each writes none in the window's page: the two libraries', React's and React Aria's for iOS and iPadOS, and an app test shows that the page holds none.

The other designs:

- **A nonce of the page's, which the policy names and which the libraries give their elements.** Both libraries take one. The policy would then let in every style that code of the page writes with it, which SEC-03 keeps out.
- **The hash of each element's text in the policy.** It lets in those texts alone. input-otp's element is empty as it is written, and takes its rules afterwards, so the policy would let in every empty element. SEC-03 would have to say so, and each update of a library that changes its text would break it.
- **No change.** The defect above.
- **No style element let in by the development server either.** Its own code writes one for each stylesheet that the window's code imports.

## Consequences

- What the libraries draw is the same in the app that `just dev` runs as in an installed one.
- An update of either library may change its rules, or its element's ID. A changed ID fails the app test. Changed rules fail nothing: whoever takes the update reads them.
- A library that a later part of the window brings, and that writes a style element, fails the build, and its rules are written into the stylesheet with the part.

## Status

Proposed.
