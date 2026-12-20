import type { TxtDocumentNode } from '@textlint/ast-node-types';
import type {
  TextlintMessage,
  TextlintPluginOptions,
  TextlintPluginPostProcessResult,
  TextlintPluginProcessor,
} from '@textlint/types';
import { parse } from './org-to-ast';

export class OrgProcessor implements TextlintPluginProcessor {
  config: TextlintPluginOptions;
  extensions: Array<string>;
  constructor(config: TextlintPluginOptions = {}) {
    this.config = config;
    this.extensions = Array.isArray(config.extensions) ? (config.extensions as Array<string>) : [];
  }

  availableExtensions() {
    return ['.org', ...this.extensions];
  }

  processor() {
    return {
      preProcess(text: string): TxtDocumentNode {
        return parse(text) as TxtDocumentNode;
      },
      postProcess(
        messages: Array<TextlintMessage>,
        filePath?: string,
      ): TextlintPluginPostProcessResult {
        return {
          messages,
          filePath: filePath ? filePath : '<org>',
        };
      },
    };
  }
}
