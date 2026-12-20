declare module 'textlint-rule-max-comma' {
  import type { TextlintRuleModule } from '@textlint/types';
  const rule: TextlintRuleModule;
  export default rule;
}

declare module 'textlint-rule-preset-ja-technical-writing' {
  import type { TextlintRuleModule, TextlintRuleOptions } from '@textlint/types';
  const preset: {
    rules: Record<string, TextlintRuleModule>;
    rulesConfig: Record<string, boolean | TextlintRuleOptions>;
  };
  export default preset;
}
