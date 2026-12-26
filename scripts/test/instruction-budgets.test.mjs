import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { budgetFor } from '../lib/instruction-budgets.mjs';

const KB = 1024;

describe('budgetFor', () => {
  it('gives the root CLAUDE.md 4 KB, and every nested one 4 KB', () => {
    assert.equal(budgetFor('CLAUDE.md'), 4 * KB);
    assert.equal(budgetFor('packages/db/CLAUDE.md'), 4 * KB);
    assert.equal(budgetFor('CLAUDE.local.md'), 4 * KB);
  });

  it('covers rules and skills, not their reference files or agents', () => {
    assert.equal(budgetFor('.claude/rules/db.md'), 3 * KB);
    assert.equal(budgetFor('.claude/skills/spec/SKILL.md'), 4 * KB);
    assert.equal(budgetFor('.claude/skills/ui-component/references/patterns.md'), undefined);
    assert.equal(budgetFor('.claude/agents/reviewer.md'), undefined);
  });

  it('covers only the named documents of docs/', () => {
    assert.equal(budgetFor('docs/open-decisions.md'), 30 * KB);
    assert.equal(budgetFor('docs/process/verify.md'), undefined);
    assert.equal(budgetFor('docs/x/CLAUDE.md'), undefined);
  });
});
