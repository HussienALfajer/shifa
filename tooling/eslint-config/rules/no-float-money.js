// Slice A-06-02 (spec A-06 "Money, abuse and privacy"; BIL-01, ADR-0018): money code never
// computes with floats. Amounts are bigint minor units and rates decimal strings worked with
// decimal.js (@shifa/money). In the files this rule covers (packages/money/src and the billing code
// of the API and the web apps) it refuses a fractional or exponent number literal, parseFloat and
// Number.parseFloat, and Math's rounding of a float (round, floor, ceil, trunc, fround).

const MATH_ROUNDING = new Set(['round', 'floor', 'ceil', 'trunc', 'fround']);

/** @param {import('estree').Node} node */
function memberName(node) {
  if (node.type !== 'MemberExpression' || node.computed) return null;
  if (node.object.type !== 'Identifier' || node.property.type !== 'Identifier') return null;
  return `${node.object.name}.${node.property.name}`;
}

/** @type {import('eslint').Rule.RuleModule} */
export const noFloatMoneyRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Money code uses bigint minor units and decimal.js, never floats.' },
    schema: [],
    messages: {
      floatLiteral:
        'No fractional number in money code: use a decimal string with @shifa/money (BIL-01).',
      parseFloat: 'No parseFloat in money code: parse decimal strings with @shifa/money.',
      mathRounding:
        'No Math.{{name}} in money code: round with @shifa/money (roundToUnit, toMinor).',
    },
  },
  create(context) {
    return {
      Literal(node) {
        if (typeof node.value !== 'number' || !('raw' in node) || typeof node.raw !== 'string') {
          return;
        }
        const raw = node.raw.toLowerCase();
        if (raw.startsWith('0x') || raw.startsWith('0o') || raw.startsWith('0b')) return;
        if (raw.includes('.') || raw.includes('e')) {
          context.report({ node, messageId: 'floatLiteral' });
        }
      },
      CallExpression(node) {
        const { callee } = node;
        if (callee.type === 'Identifier' && callee.name === 'parseFloat') {
          context.report({ node, messageId: 'parseFloat' });
          return;
        }
        const name = memberName(callee);
        if (name === 'Number.parseFloat') {
          context.report({ node, messageId: 'parseFloat' });
          return;
        }
        if (name?.startsWith('Math.')) {
          const fn = name.slice('Math.'.length);
          if (MATH_ROUNDING.has(fn)) {
            context.report({ node, messageId: 'mathRounding', data: { name: fn } });
          }
        }
      },
    };
  },
};
