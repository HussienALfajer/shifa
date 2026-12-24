// The drift check of the patient app's words (scripts/lib/drift-app-l10n.mjs).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import config from '../drift.config.mjs';

const checks = Array.isArray(config) ? config : config.checks;
const at = (name) => checks.findIndex((check) => check.name === name);

describe('app-l10n drift check', () => {
  it('runs after i18n, whose ARB it reads', () => {
    assert.ok(at('i18n') >= 0 && at('app-l10n') > at('i18n'));
    const { inputs } = checks[at('app-l10n')];
    const arb = checks[at('i18n')].outputs.some((out) => inputs[0].startsWith(out));
    assert.ok(arb, 'reads what i18n writes');
  });

  it('covers the whole generated folder', () => {
    assert.deepEqual(checks[at('app-l10n')].outputs, ['apps/patient-app/lib/src/l10n/generated']);
  });
});
