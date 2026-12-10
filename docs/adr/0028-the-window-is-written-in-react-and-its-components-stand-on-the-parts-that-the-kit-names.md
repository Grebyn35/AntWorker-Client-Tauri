# ADR-0028: The window is written in React, and its components stand on the parts that the kit names

## Context

The fourth step builds the components that the boards use, and chooses which libraries a component is built on, which components it takes as source from the kit that this one was made from, and where the typefaces' files come from ([the plan](../plan.md#the-steps), ADR-0003). Until then the window's code is TypeScript with no library of its own but Tauri's: the bridge, the logger, and the plain line that says an update is ready.

What the kit says of its components, in `design/kit/README.md`:

- The components that it adds take their behavior and their accessibility from React Aria Components, through the headless parts of version 3 of HeroUI, and their whole look from the kit's stylesheet, with none of HeroUI's styles. Two of them, `Sidebar` and `QrCode`, are React's alone, with no part of HeroUI's. The stylesheet's rules name the classes that those parts render, such as `.checkbox__control`, `.modal__dialog` and `.toast-region--bottom`.
- Where Beautiful UI, the kit that this one was made from, has a component of its own, such as the button, the switch, the chip and the segmented control, the kit's is Beautiful UI's. Beautiful UI is under the MIT license, at its commit `44a274e`, whose components are React's, styled with Tailwind's classes, which `class-variance-authority` gives each variant and `clsx` and `tailwind-merge` join (its `package.json`, `components/atoms/` and `lib/`). Of those components, the kit's compiled script puts the button alone on another part: on React Aria Components' button, whose `isDisabled` and `onPress` the kit's file of properties, `components/index.d.ts`, gives it.
- Its compiled script reads React from the page. Its stylesheet holds Tailwind's classes that name the tokens, such as `bg-surface` and `text-ink-2`, which its README gives for the layout around the components. The boards write their layout with the tokens' variables, such as `var(--ink-2)`, in the elements' styles.

React, `react-aria-components`, `@heroui/react`, `tailwindcss`, `class-variance-authority`, `clsx`, `tailwind-merge` and `iconoir-react` are under the MIT or the Apache-2.0 license (npm's registry, 2026-12-09), which CODE-11's list holds. React Aria Components documents the screen readers that it is tested with (ADR-0016).

The alternatives were:

- React with React Aria Components alone: the same behavior, with the markup and the classes of each component written here, where the kit's rules were written for HeroUI's.
- Another framework, such as Solid or Svelte, with accessible parts of its own: no component and no rule of the kit would apply as it is written, and each component's keys, focus and announcements would be written and proven here.
- No framework, as the window's code is now: the same, by hand.

## Decision

- **The window's code is TypeScript with React.** Each area's part of the window draws its screens as React's components, from the components of `src/components/` (UI-02).
- **A component that the kit adds on a part of HeroUI's stands on that part,** whose behavior and accessibility are React Aria Components', and one that the kit adds on none, such as `Sidebar`, which holds HeroUI's avatar, badge and tooltip, is written here in React. Its look is the client's own stylesheet in `src/components/`, written from the kit's: HeroUI's rules of its parts' layout, with their look taken out, as the kit's stylesheet holds them, HeroUI's rules of the fade at the ends of a row of tabs, which the kit's stylesheet leaves out, and the kit's look. No stylesheet of HeroUI's package is loaded. HeroUI's parts draw the kit's icons, iconoir's, which the window's build puts in the place of HeroUI's own, as the kit's script does.
- **A component that the kit takes from Beautiful UI is taken as source from Beautiful UI's commit `44a274e`,** under its license, whose notice the installed app holds (CODE-12), with the libraries that its source builds its classes with. The button stands on React Aria Components' button, as the kit's does.
- **The two typefaces' files are the kit's,** copied as they are into `src/components/fonts/`, with their license texts, and no package of either typeface.
- **Tailwind's classes name the tokens** in the components taken from Beautiful UI, as they do there, and in the layout around the components, as the kit's README gives them. Tailwind builds the window's stylesheet from the classes that the code uses, with the components' own rules.

## Consequences

- The plain line that says an update is ready stays plain elements until the fifth step replaces it (UI-02).
- A product changes a component by changing its source (ADR-0003), and a component's look by its stylesheet and the tokens (ADR-0014), and keeps React for its screens.
- Which other library a part is built on is chosen when the part is built.
- An update of HeroUI can rename a part's class or its `data-slot`, or move its icons: the window's build fails where the stylesheets or the icons stand on a name that HeroUI's code doesn't hold, so a product finds it before a part loses its look.

## Status

Accepted.
