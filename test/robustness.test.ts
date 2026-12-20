import { assert, describe, it } from 'vitest';
import { test } from '@textlint/ast-tester';
import { TextlintKernel } from '@textlint/kernel';
import type { TextlintRuleModule } from '@textlint/types';
import OrgPlugin from '../src/index';
import { parse } from '../src/org-to-ast';
import { knownParserFailures, syntaxCases } from './cases/syntax';

// oxlint-disable-next-line typescript/no-explicit-any
type Node = any;

const toCrlf = (text: string) => text.replace(/\n/g, '\r\n');

// checkTree verifies what textlint rules and fixers rely on beyond
// @textlint/ast-tester: raw matches the source, children stay inside their
// parent, values are strings, and typed nodes are reachable only through
// `children` (textlint visits every typed property and fails on shared ones).
function checkTree(text: string, node: Node, parent?: Node): void {
  const [start, end] = node.range as [number, number];
  assert.isAtMost(start, end, `${node.type} range is inverted`);
  assert.isAtMost(end, text.length, `${node.type} range passes the end`);
  assert.equal(node.raw, text.slice(start, end), `${node.type} raw does not match range`);
  if (parent) {
    assert.isAtLeast(start, parent.range[0], `${node.type} starts before ${parent.type}`);
    assert.isAtMost(end, parent.range[1], `${node.type} ends after ${parent.type}`);
  }
  if (node.value !== undefined) {
    assert.isString(node.value, `${node.type} value is not a string`);
  }
  for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
    if (key === 'children' || key === 'parent' || child === null || typeof child !== 'object') {
      continue;
    }
    assert.notProperty(child, 'type', `${node.type}.${key} is a typed object outside children`);
  }
  for (const child of (node.children ?? []) as Node[]) {
    checkTree(text, child, node);
  }
}

// shape keeps what must not depend on line endings: node types and values.
const shape = (node: Node): unknown => ({
  type: node.type,
  value: node.value,
  children: (node.children as Node[] | undefined)?.map(shape),
});

// visitAll reads the source of every node, as rules do through getSource.
const visitAll: TextlintRuleModule = (context) => {
  const handler = (node: Node) => {
    context.getSource(node);
  };
  return Object.fromEntries(
    [...Object.values(context.Syntax), 'UNKNOWN'].map((type) => [type, handler]),
  );
};

describe('syntax cases', () => {
  for (const [name, lf] of Object.entries(syntaxCases)) {
    describe(name, () => {
      for (const [eol, text] of [
        ['LF', lf],
        ['CRLF', toCrlf(lf)],
      ] as const) {
        it(`${eol}: produces a valid TxtAST`, () => {
          const ast = parse(text);
          test(ast);
          checkTree(text, ast);
        });

        it(`${eol}: lints without errors`, async () => {
          const result = await new TextlintKernel().lintText(text, {
            filePath: '/virtual/case.org',
            ext: '.org',
            plugins: [{ pluginId: 'org', plugin: OrgPlugin }],
            rules: [{ ruleId: 'visit-all', rule: visitAll }],
          });
          assert.deepEqual(result.messages, []);
        });
      }

      it('CRLF: yields the same nodes as LF', () => {
        assert.deepEqual(shape(parse(toCrlf(lf))), shape(parse(lf)));
      });
    });
  }
});

// These fail with the current parser (orga 5.0.0). it.fails passes while the
// parse throws, and starts failing once the parser handles the input: then
// move the case into syntaxCases. See docs/parser-requirements.md.
describe('known parser failures', () => {
  for (const [name, text] of Object.entries(knownParserFailures)) {
    it.fails(name, () => {
      const ast = parse(text);
      test(ast);
      checkTree(text, ast);
    });
  }
});
