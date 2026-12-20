import { assert, describe, it } from 'vitest';
import path from 'path';
import { TextlintKernel } from '@textlint/kernel';
import fs from 'fs';
import { parse } from '../src/org-to-ast';
import OrgPlugin from '../src/index';
import { OrgProcessor } from '../src/OrgProcessor';
import { nodeTypes as Syntax } from '../src/mapping';
import maxComma from 'textlint-rule-max-comma';

describe('OrgProcessor-test', () => {
  describe('#parse', () => {
    it('should return AST', () => {
      const result = parse(`
This is text.
      `);
      assert(result.type === Syntax.document);
    });

    it('text should Paragraph', () => {
      const result = parse(`
This is text.
      `);
      const target = result.children[0];
      assert.equal(target.type, Syntax.paragraph);
    });

    it('list item should List', () => {
      const result = parse(`
- List item
      `);
      const list = result.children[0];
      const listItem = list.children[0];
      assert.equal(list.type, 'List');
      assert.equal(listItem.type, Syntax['list.item']);
    });

    it('heading should Header', () => {
      const result = parse(`
** Heading
      `);
      const section = result.children[0];
      const header = section.children[0];
      assert.equal(header.type, Syntax.headline);
    });

    it('begin_src should CodeBlock', () => {
      const result = parse(`
#+begin_src
const a = 1;
#+end_src
      `);
      const target = result.children[0];
      assert.equal(target.type, Syntax.block);
    });

    it('begin_comment should Codeblock', () => {
      const result = parse(`
#+begin_comment
This is comment.
#+end_comment
      `);
      const target = result.children[0];
      assert.equal(target.type, Syntax.block);
    });

    it('begin_quote should Codeblock', () => {
      const result = parse(`
#+begin_quote
This is quote.
#+end_quote
      `);
      const target = result.children[0];
      assert.equal(target.type, Syntax.block);
    });

    it('drawer contents should not be Str', () => {
      const result = parse(`
* Heading
:PROPERTIES:
:ID: abc
:END:
:LOGBOOK:
CLOCK: [2021-01-01 Fri 10:00]--[2021-01-01 Fri 11:00] =>  1:00
:END:
`);
      const section = result.children[0];
      const drawers = section.children.slice(1, 3);
      assert.lengthOf(drawers, 2);
      for (const drawer of drawers) {
        assert.equal(drawer.type, 'UNKNOWN');
        assert.isUndefined(drawer.children);
      }
    });

    it('latex environment should not be Str', () => {
      const result = parse(`
\\begin{equation}
x=1
\\end{equation}
`);
      const target = result.children[0];
      assert.equal(target.type, 'UNKNOWN');
      assert.isUndefined(target.children);
    });

    it('horizontal should HorizontalDef', () => {
      const result = parse(`
-----
      `);
      const target = result.children[0];
      assert.equal(target.type, Syntax.hr);
    });

    // inline ================

    it('inline text should Str', () => {
      const result = parse(`
This is text.
      `);
      const paragraph = result.children[0];
      const text = paragraph.children[0];
      assert.equal(text.type, Syntax['text.plain']);
    });

    it('inline code should Code', () => {
      const result = parse(`
~const a = 1;~
      `);
      const paragraph = result.children[0];
      const code = paragraph.children[0];
      assert.equal(code.type, Syntax['text.code']);
    });

    it('emphasis text should Emphasis', () => {
      const result = parse(`
*This is text.*
      `);
      const paragraph = result.children[0];
      const emphasis = paragraph.children[0];
      assert.equal(emphasis.type, Syntax['text.bold']);
    });

    it('link should Link', () => {
      const result = parse(`
[[http://example.com/][Example Domain]]
      `);
      const paragraph = result.children[0];
      const link = paragraph.children[0];
      assert.equal(link.type, Syntax.link);
      assert.equal(link.url, 'http://example.com/');
    });

    it('footnote should FootnoteReference', () => {
      const result = parse(`
[fn:1] This is a footnote
      `);
      const target = result.children[0];
      assert.equal(target.type, Syntax.footnote);
    });
  });

  describe('extensions option', () => {
    it('should support .org by default', () => {
      assert.deepEqual(new OrgProcessor().availableExtensions(), ['.org']);
    });

    it('should add the configured extensions', () => {
      const processor = new OrgProcessor({ extensions: ['.orgmode'] });
      assert.deepEqual(processor.availableExtensions(), ['.org', '.orgmode']);
    });
  });

  const lintFile = (filePath: string, options: boolean | Record<string, unknown> = true) => {
    const kernel = new TextlintKernel();
    const text = fs.readFileSync(filePath, 'utf-8');
    return kernel.lintText(text, {
      filePath,
      ext: '.org',
      plugins: [
        {
          pluginId: 'org',
          plugin: OrgPlugin,
          options,
        },
      ],
      rules: [{ ruleId: 'textlint-rule-max-comma', rule: maxComma }],
    });
  };

  describe('OrgPlugin', () => {
    describe('when target file is a Org', () => {
      it('should report lint error', () => {
        const fixturePath = path.join(__dirname, '/fixtures/lint-error.org');
        return lintFile(fixturePath).then((results) => {
          assert(results.messages.length > 0);
          assert(results.filePath === fixturePath);
        });
      });

      it('should lint files with a configured extension', async () => {
        const fixturePath = path.join(__dirname, '/fixtures/lint-error.org');
        const kernel = new TextlintKernel();
        const results = await kernel.lintText(fs.readFileSync(fixturePath, 'utf-8'), {
          filePath: '/virtual/lint-error.orgmode',
          ext: '.orgmode',
          plugins: [{ pluginId: 'org', plugin: OrgPlugin, options: { extensions: ['.orgmode'] } }],
          rules: [{ ruleId: 'textlint-rule-max-comma', rule: maxComma }],
        });
        assert.isAbove(results.messages.length, 0);
      });

      it('should report the same positions for CRLF line endings', async () => {
        const fixturePath = path.join(__dirname, '/fixtures/lint-error.org');
        const lf = fs.readFileSync(fixturePath, 'utf-8');
        const lint = (text: string) =>
          new TextlintKernel().lintText(text, {
            filePath: fixturePath,
            ext: '.org',
            plugins: [{ pluginId: 'org', plugin: OrgPlugin }],
            rules: [{ ruleId: 'textlint-rule-max-comma', rule: maxComma }],
          });
        const positions = (results: Awaited<ReturnType<typeof lint>>) =>
          results.messages.map((m) => `${m.line}:${m.column}`);
        const expected = positions(await lint(lf));
        assert.isNotEmpty(expected);
        assert.deepEqual(positions(await lint(lf.replace(/\n/g, '\r\n'))), expected);
      });

      it('should not comma check inside the code block', () => {
        const fixturePath = path.join(__dirname, '/fixtures/codeblock-test.org');
        return lintFile(fixturePath).then((results) => {
          assert(results.messages.length === 0);
        });
      });
    });
  });
});
