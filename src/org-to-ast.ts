import { parse as orgaParse } from 'orga-wasm';
import traverse from 'traverse';
import { StructuredSource } from 'structured-source';
import { nodeTypes, Loc } from './mapping';
import { ASTNodeTypes } from '@textlint/ast-node-types';
import type { TxtNodeRange, TxtNodeLocation } from '@textlint/ast-node-types';

// OrgNode is a parser node (the orga tree shape, as returned by orga-wasm)
// being rewritten in place into a textlint TxtNode.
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

// mappingKey returns the key of nodeTypes for a parser node. The parser emits
// every inline text as `text` with an optional `style`, while the mapping
// keeps the `text.<style>` keys that orga 2 used as types.
function mappingKey(node: OrgNode): string | undefined {
  if (node.type === 'text') {
    return `text.${node.style ?? 'plain'}`;
  }
  return node.type;
}

// TODO: Define return value type.
// oxlint-disable-next-line typescript/no-explicit-any
export function parse(org: string): any {
  const ast = orgaParse(org, { textlint: true }) as OrgNode;
  const src = new StructuredSource(org);
  traverse(ast).forEach(function (node: OrgNode) {
    // Only parser nodes carry a type. Plain objects such as timestamps,
    // attributes or link paths must stay untyped: textlint visits every
    // property that holds a typed object.
    if (this.notLeaf && typeof node.type === 'string') {
      delete node.parent;

      // The parser emits blank lines as emptyLine nodes. They carry no text and
      // have no textlint counterpart, so drop them before children are mapped.
      if (Array.isArray(node.children)) {
        node.children = node.children.filter(
          (child) => (child as OrgNode | undefined)?.type !== 'emptyLine',
        );
      }

      // AST node has type and position
      if (node.position) {
        node.type = nodeTypes[mappingKey(node) as keyof typeof nodeTypes] ?? 'UNKNOWN';
      }

      // map `range`, `loc` and `raw` to node
      if (typeof node.position === 'object') {
        const { position } = node;

        // Offsets count UTF-16 code units, as JavaScript string indices do.
        // Derive loc from them so that it always agrees with range.
        const range: TxtNodeRange = [position.start.offset, position.end.offset];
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

      // map `url` to Link node
      if (node.type === ASTNodeTypes.Link && typeof node.path?.value === 'string') {
        node.url = node.path.value;
      }
    }
  });
  return ast;
}
