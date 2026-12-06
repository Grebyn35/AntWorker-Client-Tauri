# ADR-0018: Tests at three levels, against a stand-in that answers what the contract documents

## Context

Every behavior has a test whose name starts with its ID (ADR-0001), and a screen is done when each state that a board draws for it has one (ADR-0006). Most behaviors of the client say what it does with an answer of the API, so most tests need an API to answer.

The client is built against the contract alone (ADR-0002). Its tests can break that in two ways: by running against one API, and so proving what that API does and the contract may not say, and by answering with whatever a test's author wrote, which the contract may not document.

The app has two halves (ADR-0013), and most behaviors are about one of them: what the shell does with the API and the device, or what a screen shows.

The alternatives were:

- tests against a running API, which ties the tests to one API, needs it wherever the tests run, and can't be made to give an answer such as an internal error when a test wants one;
- answers written by hand in each test, with nothing that holds them to the contract, which drift from it as it changes;
- every test at the level of the built app, which is the slowest level, and the one where a screen's rare states are hardest to bring about.

## Decision

- **Three levels:** a shell test runs the shell's code with no window, a window test runs the window's code with the shell stood in for at the bridge, and an app test runs the built app. A behavior is proven at the first of them that holds everything that its statement names (TEST-02).
- **A stand-in replaces only what is outside the code under test:** an API, the shell in a window test, the window in a shell test, the device, a provider, and the place that serves updates (TEST-03).
- **What stands in for an API answers what the copy of the contract documents.** Each answer and each frame that a test gives the client's code is checked against the copy, and so is each request that the code sends. A test that proves what the client does with an answer that the contract doesn't document says so (TEST-04).
- **What the tests of a behavior hold is read from its statement,** by a closed list of the kinds of part that a statement has (TEST-01).

## Consequences

- A newer copy of the contract fails the tests whose answers it no longer documents, which shows where the client's code has to follow.
- What an API does and the contract doesn't say is proven by no test. It shows where the app runs against an API, which the fifth step of [the plan](../plan.md#the-steps) is the first to do, and becomes an issue for the API (ADR-0002).
- A screen's state that an API gives rarely, such as a refusal of an overloaded deployment, is brought about by one line of a test.
- The app tests stay few: they prove what takes both halves.

## Status

Proposed.
