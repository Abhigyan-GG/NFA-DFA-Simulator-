# Subset Studio — NFA to DFA simulator

Open **index.html** in a modern browser. Keep the JavaScript and CSS files beside it. The simulator runs offline with no installation or server.

## Run a conversion

1. Choose an example or enter your own NFA. Enter states and alphabet symbols as comma-separated lists. Leave the accepting states field blank for an empty final set.
2. After changing the states or alphabet, move out of the field to update the transition grid. Enter zero or more destination states in each cell. Leave a cell blank for an empty set.
3. Select **Convert to DFA**. Read the generated transition table, then use **Next step** to see which union produced each transition. D0 always represents the start subset.
4. Enter a word under **String tester**, or leave the field empty for the empty word. Select **Run test** and expand **Compare computation paths** to compare both machines after each symbol.

The project covers CSET302 Topic 1, ordinary NFAs with one start state and single-symbol transitions. Limits for the interactive view are 16 NFA states, 8 alphabet symbols, 256 reachable DFA states and 256 symbols per word. Input and results stay in the current page until reload.

## Project materials

- [Technical report (PDF)](docs/CSET302-Simulator-Report.pdf) and [editable report source](docs/report.html). The report contains the M1 design and worked example, M2 implementation, screenshots and validation results, plus the live-demo sequence.
- [Team contribution record](docs/contributions.md). Each member should fill in their actual work and evidence.
- [Algorithm and independent runners](automata.js), [example definitions](examples.js), [browser controller](studio.js), [interface](index.html) and [styles](studio.css).

## Reproduce the checks

Run the algorithm suite with Node.js 18 or newer from the project directory.

```text
node --test tests/automata.test.js
```

The suite compares both machines with independent language rules for all words up to length six on each example. It also checks the precise subset table, empty set, input errors and conversion limit.

For optional end-to-end checks, use Python with the Playwright package and an installed Google Chrome browser.

```text
python tests/browser_check.py
```

Add `--capture` to refresh the report screenshots and PDF from the editable source.
