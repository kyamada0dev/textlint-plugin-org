// Org inputs covering block, inline and metadata syntax plus edge cases.
// Every parser behind the plugin must turn each of them, with LF and CRLF
// line endings, into a valid textlint AST. See docs/parser-requirements.md.
export const syntaxCases: Record<string, string> = {
  empty: '',
  onlyNewline: '\n',
  onlySpaces: '   \n  \n',
  noTrailingNewline: 'text without newline',
  headingOnly: '* Heading',
  headingFull: '** TODO [#A] Heading with priority :tag1:tag2:\n',
  keywords: '#+TITLE: Title\n#+AUTHOR: me\n#+OPTIONS: toc:nil\n\ntext\n',
  comment: '# a comment line\ntext\n',
  drawer: '* H\n:PROPERTIES:\n:ID: abc\n:END:\nbody\n',
  logbook:
    '* H\n:LOGBOOK:\nCLOCK: [2021-01-01 Fri 10:00]--[2021-01-01 Fri 11:00] =>  1:00\n:END:\n',
  planning: '* DONE H\nCLOSED: [2021-09-10 Fri 17:49] SCHEDULED: <2021-09-10 Fri>\n',
  inlineTimestamp: 'Meet at <2021-09-10 Fri 10:00> please.\n',
  markup: 'a *b* /c/ _d_ +e+ ~f~ =g= h\n',
  nestedMarkup: '*bold /italic/ inside*\n',
  links: '[[https://a.com][A]] [[https://b.com]] https://c.com [[file:x.org::*H][x]] [[#id]]\n',
  footnotes: 'a[fn:1] b[fn::inline note] c[fn:name:def]\n\n[fn:1] def one\n',
  lists: '- a\n- b\n  - c\n1. one\n2) two\n- [ ] todo\n- [X] done\n- term :: desc\n',
  table: '| a | b |\n|---+---|\n| 1 | 2 |\n',
  tableNoTrailingNewline: '| a | b |',
  srcBlock: '#+BEGIN_SRC python :results output\nprint(1, 2, 3)\n#+END_SRC\n',
  exampleBlock: '#+begin_example\nx, y\n#+end_example\n',
  exportBlock: '#+begin_export html\n<b>x</b>\n#+end_export\n',
  verseBlock: '#+begin_verse\nline one\nline two\n#+end_verse\n',
  centerBlock: '#+begin_center\ncentered\n#+end_center\n',
  unclosedBlock: '#+begin_src\nnot closed\n',
  fixedWidth: ': fixed width line\n: another\n',
  hr: 'a\n\n-----\n\nb\n',
  hrAtEof: '-----',
  latex: '\\begin{equation}\nx=1\n\\end{equation}\n',
  html: '@@html:<b>@@x@@html:</b>@@\n',
  entities: '\\alpha and \\rarr{}\n',
  subsup: 'H_2O and x^2\n',
  macro: '{{{macro(arg)}}}\n',
  radio: '<<<radio>>> and <<target>>\n',
  multiParagraph: 'line one\nline two\n\nsecond para\n',
  japanese: '日本語の文章です。\n二行目です。\n',
  surrogatePairs:
    '𠮷野家と🍣を食べた、とても、おいしい、です、よ、ね。\n*𠮷* [[https://a.com][🍣]]\n',
  tabs: '\t- tab list\n\ttext\n',
  deepHeadings: '* 1\n** 2\n*** 3\n**** 4\ntext\n* back\n',
  include: '#+INCLUDE: "other.org"\n',
  caption: '#+CAPTION: cap\n#+NAME: tbl\n| a |\n',
};

// Inputs that orga 4.x and 5.0.0 fail on (orgapp/orgajs#352 and stack
// overflows on large documents). orga 2.4.9 parses all of them.
export const knownParserFailures: Record<string, string> = {
  'TODO keyword without title': '* TODO\n',
  'TODO keyword without title and a body': '* TODO\n本文\n',
  'heading starting with TODO and no space': '* TODOリスト\n',
  'heading starting with TODOS': '* TODOS for next week\n',
  'link description wrapped in a list item':
    '- [[https://orgmode.org][a link whose description\n  wraps]]\n',
  'Japanese link description wrapped in a list item':
    '- 説明は[[https://a.com][長いリンク\n  文字列]]です\n',
  '2,000-row table': '| a |\n'.repeat(2000),
  '1,500 headings with bodies': '* 見出し\n本文です。\n'.repeat(750),
  '1,500 list items': '- item\n'.repeat(1500),
};
