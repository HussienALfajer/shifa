// Slice A-06-02 (BIL-01, ADR-0018): money code never computes with floats. The rule refuses
// fractional and exponent number literals, parseFloat and Math's float rounding; integers, hex,
// bigint literals and decimal strings pass.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import { createConfig } from '../../tooling/eslint-config/index.js';
import { noFloatMoneyRule } from '../../tooling/eslint-config/rules/no-float-money.js';

const root = join(import.meta.dirname, '..', '..');
const parser = createConfig({ tsconfigRootDir: root }).find((c) => c.languageOptions?.parser)
  ?.languageOptions.parser;
assert.ok(parser, 'the shared config must set a parser');

const tester = new RuleTester({ languageOptions: { parser } });

describe('shifa/no-float-money', () => {
  it('refuses floats and allows integers, bigints and decimal strings', () => {
    tester.run('no-float-money', noFloatMoneyRule, {
      valid: [
        { code: 'const a = 10; const b = 0x1f; const c = 100n;' },
        { code: "const r = dec('145.25').times(2);" },
        { code: 'const n = Number.parseInt(x, 10); const m = Math.max(1, 2);' },
        { code: "const s = '0.5';" },
      ],
      invalid: [
        { code: 'const a = 0.5;', errors: [{ messageId: 'floatLiteral' }] },
        { code: 'const a = 1e3;', errors: [{ messageId: 'floatLiteral' }] },
        { code: 'const a = parseFloat(x);', errors: [{ messageId: 'parseFloat' }] },
        { code: 'const a = Number.parseFloat(x);', errors: [{ messageId: 'parseFloat' }] },
        { code: 'const a = Math.round(x * 100);', errors: [{ messageId: 'mathRounding' }] },
        { code: 'const a = Math.floor(x);', errors: [{ messageId: 'mathRounding' }] },
      ],
    });
  });

  it('is switched on only for the files a package names as money code', () => {
    const blocks = createConfig({ tsconfigRootDir: root, money: ['src/**'] });
    const block = blocks.find((c) => c.rules?.['shifa/no-float-money']);
    assert.deepEqual(block?.files, ['src/**']);
    assert.ok(
      !createConfig({ tsconfigRootDir: root }).some((c) => c.rules?.['shifa/no-float-money']),
    );
  });
});
