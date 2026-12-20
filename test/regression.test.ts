import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { TextlintKernel } from '@textlint/kernel';
import OrgPlugin from '../src/index';
import maxComma from 'textlint-rule-max-comma';
import jaTechnicalWriting from 'textlint-rule-preset-ja-technical-writing';

// Lint results of real-world rules on sample documents. The snapshot was
// recorded with orga 2.4.9 and must stay the same when the parser changes,
// unless a change is intended. See docs/parser-requirements.md.
const documents = [
  'fixtures/lint-error.org',
  'fixtures/codeblock-test.org',
  'fixtures/regression/ja.org',
  'fixtures/regression/sample.org',
];

const rules = [
  { ruleId: 'max-comma', rule: maxComma },
  ...Object.entries(jaTechnicalWriting.rules).map(([id, rule]) => ({
    ruleId: `ja-technical-writing/${id}`,
    rule,
    options: jaTechnicalWriting.rulesConfig[id],
  })),
];

const lint = async (text: string, filePath: string) => {
  const result = await new TextlintKernel().lintText(text, {
    filePath,
    ext: '.org',
    plugins: [{ pluginId: 'org', plugin: OrgPlugin }],
    rules,
  });
  return result.messages.map(
    (m) => `${m.line}:${m.column} ${m.ruleId} ${m.message.split('\n')[0]}`,
  );
};

describe('lint results on sample documents', () => {
  for (const document of documents) {
    const filePath = path.join(__dirname, document);
    const text = fs.readFileSync(filePath, 'utf-8');

    it(document, async () => {
      expect(await lint(text, filePath)).toMatchSnapshot();
    });

    it(`${document} with CRLF line endings`, async () => {
      expect(await lint(text.replace(/\n/g, '\r\n'), filePath)).toEqual(await lint(text, filePath));
    });
  }
});
