import { assert, describe, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { test, isTxtAST } from '@textlint/ast-tester';
import { parse } from '../src/org-to-ast';

describe('Compliance tests', function () {
  describe('compatible for Unist', function () {
    it('should have position', function () {
      const AST = parse('text');
      test(AST); // if the AST is invalid, then throw Error
      assert.isTrue(isTxtAST(AST));
      assert(typeof AST.position === 'object');
      assert(typeof AST.position.start === 'object');
      assert(typeof AST.position.start.line === 'number');
      assert(typeof AST.position.start.column === 'number');
      assert(typeof AST.position.end === 'object');
      assert(typeof AST.position.end.line === 'number');
      assert(typeof AST.position.end.column === 'number');
    });
  });

  describe('valid TxtAST for fixtures', function () {
    const fixturesDir = path.join(__dirname, 'fixtures');
    for (const name of fs.readdirSync(fixturesDir).filter((f) => f.endsWith('.org'))) {
      it(name, function () {
        const text = fs.readFileSync(path.join(fixturesDir, name), 'utf-8');
        test(parse(text));
      });
    }
  });

  describe('CRLF line endings', function () {
    const fixturesDir = path.join(__dirname, 'fixtures');
    // shape lists node types and values, which must not depend on line endings.
    // oxlint-disable-next-line typescript/no-explicit-any
    const shape = (node: any): unknown => ({
      type: node.type,
      value: node.value,
      // oxlint-disable-next-line typescript/no-explicit-any
      children: node.children?.map((child: any) => shape(child)),
    });
    for (const name of fs.readdirSync(fixturesDir).filter((f) => f.endsWith('.org'))) {
      it(name, function () {
        const lf = fs.readFileSync(path.join(fixturesDir, name), 'utf-8');
        const crlf = lf.replace(/\n/g, '\r\n');
        const ast = parse(crlf);
        test(ast);
        assert.deepEqual(shape(ast), shape(parse(lf)));
      });
    }
  });
});
