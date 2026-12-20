# Org Parser Requirements for textlint-plugin-org

This document describes the Org parser behind the plugin: what the plugin
needs from it, how the parser is integrated, and how to verify a new parser
version with the test suites in this repository.

Status as of 2026-12-20: the plugin parses with `orga-wasm` 0.1.0, the
WebAssembly build of [orga-rust](https://github.com/kyamada0dev/orga-rust), a
Rust port of `orga` that fixes the defects listed in
[Why orga was replaced](#why-orga-was-replaced). `orga-wasm` 0.1.0 meets every
[requirement](#requirements).

## How the plugin uses the parser

- The plugin is a textlint plugin published as CommonJS (`lib/`), built with
  TypeScript, and requires Node.js 22.12 or later.
- `src/OrgProcessor.ts` calls `parse(text)` from `src/org-to-ast.ts` in
  `preProcess`. That is the only place the parser is called:

  ```ts
  import { parse as orgaParse } from 'orga-wasm';
  const ast = orgaParse(org, { textlint: true });
  ```

  The `textlint` option returns blocks, drawers and LaTeX environments as
  leaves and keeps every `value` a string (requirements 5 and 7).

- `src/org-to-ast.ts` walks the parser AST in place and turns it into a
  textlint AST (TxtAST): it maps node types (`src/mapping.ts`), sets `range`,
  `loc` and `raw`, and removes what textlint cannot handle.

### Dependency

`orga-wasm` is not on the npm registry. `package.json` points at the tarball
attached to an orga-rust GitHub Release:

```json
"orga-wasm": "https://github.com/kyamada0dev/orga-rust/releases/download/v0.1.0/orga-wasm-0.1.0.tgz"
```

- `package-lock.json` records the tarball's integrity hash, and npm refuses a
  download that does not match. orga-rust's release workflow never replaces
  a published asset; fixes ship as new versions.
- Users who install the plugin download `orga-wasm` from the same URL. The
  orga-rust repository must stay public.
- Dependabot does not update URL dependencies. Update `orga-wasm` by hand, as
  described in [Updating orga-wasm](#updating-orga-wasm).

## AST contract

`orga-wasm` returns the `orga` tree shape. A parser that returns the same
shape for the fields below can be swapped in by changing only the import. Any
other shape needs a matching change in `src/org-to-ast.ts` and
`src/mapping.ts`.

### Every node

| Field                                          | Type           | Notes                                                                                                                  |
| ---------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `type`                                         | string         | Node type, see the table below. Only nodes have a string `type`.                                                       |
| `children`                                     | array of nodes | Present on parent nodes only.                                                                                          |
| `position.start.offset`, `position.end.offset` | number         | **Offsets in UTF-16 code units** into the input string, end exclusive. Required on every node that covers source text. |
| `position.start.line`, `.column` (and end)     | number         | 1-based. Not used by the plugin, which derives `loc` from offsets.                                                     |
| `value`                                        | string         | Optional. Must be a string when present.                                                                               |

[IMPORTANT] Offsets must count UTF-16 code units, as JavaScript string indices
do, not UTF-8 bytes or Unicode scalar values. Japanese text and surrogate
pairs (for example `𠮷` and emoji) are common in documents linted with this
plugin; byte offsets shift every position after the first non-ASCII character.

### Node types the plugin maps

| Parser node                         | Extra fields used         | textlint type                           |
| ----------------------------------- | ------------------------- | --------------------------------------- |
| `document`                          |                           | `Document`                              |
| `paragraph`                         |                           | `Paragraph`                             |
| `list`                              |                           | `List`                                  |
| `list.item`                         |                           | `ListItem`                              |
| `headline`                          |                           | `Header`                                |
| `block` (`#+begin_X` ... `#+end_X`) | `value`: body text        | `CodeBlock` (leaf)                      |
| `hr`                                |                           | `HorizontalRule`                        |
| `text` without `style`              | `value`                   | `Str`                                   |
| `text` with `style: 'code'`         | `value`                   | `Code`                                  |
| `text` with `style: 'bold'`         | `value`                   | `Emphasis`                              |
| `link`                              | `path.value`: link target | `Link` (`url` is set from `path.value`) |
| `footnote` (definition)             |                           | `FootnoteReference`                     |

Every other node with a position becomes `UNKNOWN`. Nodes that need attention:

| Parser node                                                                                                                                   | Handling                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `drawer`, `latex` (environment)                                                                                                               | Leaves with their `value` (from the parser's `textlint` option), so their contents are not linted. |
| `emptyLine`                                                                                                                                   | Removed by the plugin.                                                                             |
| `newline`, `section`, `stars`, `todo`, `tags`, `keyword`, `planning`, `list.item.bullet`, table nodes, `opening`, `closing`, `link.path`, ... | Become `UNKNOWN`. Text inside table cells and link descriptions stays `Str`.                       |

## Requirements

The parser MUST:

1. **Parse every input without throwing.** Return a best-effort AST for
   malformed Org text (for example, an unclosed block becomes text).
2. **Have no recursion limit tied to document size.** Documents of tens of
   thousands of lines of headings, list items or table rows must parse.
3. **Report UTF-16 offsets** for every node (see the contract above), with
   `start.offset <= end.offset <= input.length`, and every child inside its
   parent.
4. **Parse CRLF input completely**, with offsets into the CRLF text, and
   produce the same node types and values as for the LF version of the text.
5. **Keep code and metadata out of text nodes.** Bodies of source, example,
   export, comment and quote blocks, drawers (`:PROPERTIES:`, `:LOGBOOK:`,
   custom drawers) and LaTeX environments are exposed as a string `value` on
   a leaf node, not as `text` children.
6. **Expose typed nodes only through `children`.** Other properties must not
   hold objects with a `type`, and no object may appear twice in the tree:
   textlint visits every typed property and fails with
   `Cannot redefine property: parent` on a shared node.
7. **Use strings for `value`.** Put structured data (timestamps and so on) in
   other properties.

The test suites below check all of these.

## Plugin-side handling

These parts of `src/org-to-ast.ts` remain on purpose:

| Handling                                                         | Reason                                                                                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Convert only objects with a string `type`                        | Guard for requirement 6: plain objects (timestamps, attributes, link paths) are never typed by the plugin.                 |
| Derive `loc` from offsets with `StructuredSource`                | Keeps `loc` consistent with `range` in textlint's 0-based columns.                                                         |
| Filter `emptyLine` nodes                                         | The tree shape has blank-line nodes, which textlint has no type for. Tests index `children[0]` after a leading blank line. |
| `mappingKey`: map `text` by `style` onto the `text.<style>` keys | The mapping keeps the type names that orga 2 used.                                                                         |

Removed when switching to `orga-wasm`, because the parser now meets the
requirement: CRLF normalization and offset mapping (requirement 4), dropping
the text children of blocks, drawers and LaTeX environments (5), and deleting
non-string values (7).

## Why orga was replaced

`orga` 4.x and 5.0.0 throw on common inputs, reported upstream as
[orgapp/orgajs#352](https://github.com/orgapp/orgajs/issues/352) (open, no
response as of 2026-12-20). In textlint, a throwing parser makes the whole
file fail with `Failed to parse text by plugin: org`, so nothing in that file
is linted.

| Input                                                   | orga 2.4.9                 | orga 3.2.1   | orga 4.7.1                 | orga 5.0.0                 | orga-wasm 0.1.0 |
| ------------------------------------------------------- | -------------------------- | ------------ | -------------------------- | -------------------------- | --------------- |
| `* TODO` (keyword, no title)                            | ok                         | ok           | throws                     | throws                     | ok              |
| `* TODOリスト`, `* TODOS for next week`                 | ok                         | ok           | throws                     | throws                     | ok              |
| List item whose link description wraps to the next line | ok                         | throws       | throws                     | throws                     | ok              |
| 2,000-row table                                         | ok                         | ok           | throws                     | throws                     | ok              |
| About 1,000 lines of headings or list items             | ok (fails at 4,000-16,000) | ok (32,000+) | throws                     | throws                     | ok              |
| CRLF line endings                                       | ok (`\r` left in text)     | ok           | stops after the first line | stops after the first line | ok              |

Root causes in orga (`main`, `e54a9bd`), as identified in the issue:

- `packages/orga/src/tokenize/headline.ts`: the TODO keyword pattern lacks a
  group around the alternation, so the "followed by whitespace" lookahead
  applies only to the last keyword.
- `packages/orga/src/tokenize/list.ts`, `packages/orga/src/utils.ts`: inline
  tokenizing reads across lines, so a `newline` inside a link exits the list
  item while the link is still open.
- `packages/orga/src/parse/index.ts`: `advance()` recurses on every step,
  overflowing the call stack on large documents.

`orga-wasm` 0.1.0 also parses a drawer right after a paragraph as a drawer
(orga parsed its contents as paragraph text), and is faster: a 520 KB
document takes about 0.5 s, against about 17 s with orga 5.0.0.

## Desired improvements (decisions needed)

These are existing limitations, kept as they are because the expected
behavior needs a decision. Each changes lint results, so agree on the
behavior first; some need parser changes in orga-rust.

- **List item text is skipped by most rules.** Rules commonly check only `Str`
  whose parent is `Paragraph` (`textlint-rule-helper`'s `isPlainStrNode`).
  Markdown produces `ListItem > Paragraph > Str`; this plugin produces
  `ListItem > Str`. Open points: which children to wrap (bullet, checkbox,
  description-list term `term ::`), continuation-line indentation.
- **List structure**: the tree shape nests a list after its parent item as a
  sibling, and a block or a second paragraph inside an item ends the list.
- **Fixed-width lines** (`: text`) are parsed as paragraphs and linted.
- **Inline markup**: `*bold*` becomes an `Emphasis` leaf without `Str`
  children; `/italic/`, `_underline_`, `+strike+` and `=verbatim=` become
  `UNKNOWN`, so their text is not linted. Mapping (for example bold to
  `Strong`) needs a decision.
- **Keyword values** such as `#+TITLE:` are not linted.
- **`verse` and `center` blocks** are mapped to `CodeBlock` and not linted,
  although they contain prose.
- **Footnote definitions** are mapped to `FootnoteReference`.
- **Inline HTML (`@@html:...@@`), entities, macros, radio targets** are parsed
  as plain text.

## Test materials

Run everything with `npm test` (vitest). Run `npm run typecheck`, `npm run
lint` and `npm run format:check` as well before committing.

| File                        | What it checks                                                                                                                                                                                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/cases/syntax.ts`      | Shared inputs: `syntaxCases`, 50 Org constructs and edge cases, including the inputs that orga 4.x and 5.0.0 threw on and documents large enough to overflow orga's call stack.                                                                                                                                                          |
| `test/robustness.test.ts`   | For every syntax case, with LF and CRLF line endings: a valid TxtAST (`@textlint/ast-tester`), `raw` equal to the source range, children inside parents, string values, typed nodes only in `children`, linting through the textlint kernel with a rule that visits every node, and the same nodes for CRLF as for LF. Requirements 1-7. |
| `test/regression.test.ts`   | Lint results of `max-comma` and `textlint-rule-preset-ja-technical-writing` on `test/fixtures/*.org` and `test/fixtures/regression/*.org`, compared with `test/__snapshots__/regression.test.ts.snap`, and identical results for CRLF. The snapshot equals the output with `orga` 2.4.9, and `orga-wasm` 0.1.0 reproduces it.            |
| `test/ast.test.ts`          | Every fixture is a valid TxtAST, also with CRLF line endings.                                                                                                                                                                                                                                                                            |
| `test/OrgProcessor.test.ts` | Node type mapping for each construct, drawers and LaTeX as leaves, the `extensions` option, and linting through the kernel.                                                                                                                                                                                                              |

To record a parser defect before it is fixed, add the input with
`it.fails` in `test/robustness.test.ts`, so the test passes while the parser
fails and starts failing once a fixed version handles the input.

## Updating orga-wasm

1. Install the new release asset and check that the integrity hash in
   `package-lock.json` matches the one published with the release:

   ```sh
   npm install --save-prod "orga-wasm@https://github.com/kyamada0dev/orga-rust/releases/download/vX.Y.Z/orga-wasm-X.Y.Z.tgz"
   ```

2. Run `npm test`, `npm run typecheck`, `npm run lint` and
   `npm run format:check`.
3. If the regression snapshot changes, review every changed message. Update
   the snapshot (`npx vitest run -u`) only for intended changes, and record
   why in the commit message.
4. Check a fresh install: `npm pack`, install the tarball with `textlint` in
   an empty directory, and lint `test/fixtures/*.org`. `lint-error.org` must
   report 3 problems with `max-comma`, and `codeblock-test.org` none.
5. Check the CI matrix (Node.js 22, 24, 26) and the Docker image
   (`docker build --target run .`).
