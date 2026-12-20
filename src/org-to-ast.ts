import { parse as orgaParse } from 'orga-wasm';
import traverse from 'traverse';
import { StructuredSource } from 'structured-source';
import { nodeTypes, Loc } from './mapping';
import { ASTNodeTypes } from '@textlint/ast-node-types';
import type { TxtNodeRange, TxtNodeLocation } from '@textlint/ast-node-types';

// OrgNode is an orga node being rewritten in place into a textlint TxtNode.
type OrgNode = {
  type?: string;
  parent?: unknown;
  position?: Loc;
  loc?: TxtNodeLocation;
  range?: TxtNodeRange;
  raw?: string;
  value?: unknown;
  url?: string;
  style?: string;
  path?: { value?: string };
  children?: unknown[];
};

const LEAF_ORGA_TYPES = new Set(['block', 'drawer', 'latex']);

// mappingKey returns the key of nodeTypes for an orga node. orga 4+ emits
// every inline text as `text` with an optional `style`, while the mapping
// keeps the `text.<style>` keys that earlier orga versions used as types.
function mappingKey(node: OrgNode): string | undefined {
  if (node.type === 'text') {
    return `text.${node.style ?? 'plain'}`;
  }
  return node.type;
}

// normalizeLineEndings replaces CRLF with LF. toOriginalOffset maps an offset
// in the returned text to the same position in the original text.
function normalizeLineEndings(original: string): {
  text: string;
  toOriginalOffset: (offset: number) => number;
} {
  // Offsets, in the normalized text, of each LF that lost its CR.
  const lfOffsets: number[] = [];
  for (let i = original.indexOf('\r\n'); i !== -1; i = original.indexOf('\r\n', i + 2)) {
    lfOffsets.push(i - lfOffsets.length);
  }
  if (lfOffsets.length === 0) {
    return { text: original, toOriginalOffset: (offset) => offset };
  }
  const toOriginalOffset = (offset: number): number => {
    // Count removed CRs before offset. An offset right before an LF stays
    // before its CR, so a node never ends with a dangling CR.
    let low = 0;
    let high = lfOffsets.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (lfOffsets[mid] < offset) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    return offset + low;
  };
  return { text: original.replace(/\r\n/g, '\n'), toOriginalOffset };
}

// TODO: Define return value type.
// oxlint-disable-next-line typescript/no-explicit-any
export function parse(org: string): any {
  // orga 4+ stops after the first line of CRLF text, so parse LF text and
  // map its offsets back onto the original.
  const { text, toOriginalOffset } = normalizeLineEndings(org);
  const ast = orgaParse(text, { textlint: true }) as OrgNode;
  const src = new StructuredSource(org);
  traverse(ast).forEach(function (node: OrgNode) {
    // Only orga nodes carry a type. Plain objects such as timestamps or
    // attributes must stay untyped: textlint walks every typed property, and
    // orga shares some of these objects between nodes.
    if (this.notLeaf && typeof node.type === 'string') {
      delete node.parent;

      // orga 4+ emits blank lines as emptyLine nodes. They carry no text and
      // have no textlint counterpart, so drop them before children are mapped.
      if (Array.isArray(node.children)) {
        node.children = node.children.filter(
          (child) => (child as OrgNode | undefined)?.type !== 'emptyLine',
        );
      }

      // orga 4+ keeps the body of blocks, drawers and LaTeX environments in
      // `value` and also adds it as text children, which rules would check
      // as Str. Keep these nodes as leaves, as textlint expects for CodeBlock.
      if (LEAF_ORGA_TYPES.has(node.type)) {
        delete node.children;
      }

      // AST node has type and position
      if (node.position) {
        node.type = nodeTypes[mappingKey(node) as keyof typeof nodeTypes] ?? 'UNKNOWN';
      }

      // map `range`, `loc` and `raw` to node
      if (typeof node.position === 'object') {
        const { position } = node;

        // Derive loc from the offsets: orga reports a line/column past the end
        // of the last line for nodes that end with the final newline, while
        // its offsets stay accurate.
        const range: TxtNodeRange = [
          toOriginalOffset(position.start.offset),
          toOriginalOffset(position.end.offset),
        ];
        node.loc = src.rangeToLocation(range);
        node.range = range;
        node.raw = org.slice(range[0], range[1]);
        Object.defineProperty(node, 'position', {
          enumerable: false,
          configurable: false,
          writable: false,
          value: position,
        });
      }

      // textlint requires `value` to be a string. orga stores structured data
      // there for some nodes (e.g. planning timestamps, which the parent
      // planning node also keeps), so drop it.
      if (node.value !== undefined && typeof node.value !== 'string') {
        delete node.value;
      }

      // map `url` to Link node
      if (node.type === ASTNodeTypes.Link && typeof node.path?.value === 'string') {
        node.url = node.path.value;
      }
    }
  });
  return ast;
}
