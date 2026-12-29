// Every tooth is a button with its name and what it has, in both drawings (slice plan 4); axe.
import { teethIn } from '@shifa/dental-chart';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { adult, child, mixed, rec } from './build.ts';
import { button, Page } from './mount.tsx';

const RECORDS = [
  rec(16, 'caries', 'finding', ['O']),
  rec(16, 'crown', 'planned'),
  rec(26, 'fracture', 'finding'),
  rec(46, 'extracted'),
];

describe.each(['solid', 'flat'] as const)('%s', (drawing) => {
  const open = async (teeth = adult) => {
    const page = await render(<Page drawing={drawing} teeth={teeth} records={RECORDS} />);
    await expect
      .poll(() => document.querySelectorAll('[data-tooth]').length, { timeout: 30_000 })
      .toBe(teethIn(teeth).length);
    return page;
  };

  it.each([
    ['permanent', adult],
    ['mixed', mixed],
    ['primary', child],
  ])(
    'has a named button for every tooth of a %s mouth, in the order they stand',
    async (_, teeth) => {
      const page = await open(teeth);
      const names = [...document.querySelectorAll('[data-tooth]')];
      expect(names.map((b) => Number(b.getAttribute('data-tooth')))).toEqual(teethIn(teeth));
      for (const b of names) expect(b.getAttribute('aria-label')).toMatch(/^السن \d\d، ./);
      await expect.element(page.getByRole('group', { name: 'رسم الفم' })).toBeInTheDocument();
    },
  );

  it('says what a tooth has, and shows its sign beside the number', async () => {
    await open();
    expect(button(16).getAttribute('aria-label')).toBe(
      'السن 16، الرحى الأولى العلوية اليمنى، نخر على الإطباقي، في الخطة: تاج',
    );
    expect(button(26).querySelector('[data-sign="fracture"]')).not.toBeNull();
    expect(button(46).hasAttribute('data-gone')).toBe(true);
  });

  it('is one Tab stop, walked with the arrows, chosen with Enter', async () => {
    await open();
    expect(document.querySelectorAll('[data-tooth][tabindex="0"]')).toHaveLength(1);
    button(18).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}');
    expect(document.activeElement).toBe(button(46));
    expect(button(46).getAttribute('aria-pressed')).toBe('false');
    await userEvent.keyboard('{Enter}');
    expect(button(46).getAttribute('aria-pressed')).toBe('true');
    expect(button(46).tabIndex).toBe(0);
  });

  it('passes axe', async () => {
    await open();
    const { violations } = await axe.run(document.body, {
      rules: { region: { enabled: false }, 'document-title': { enabled: false } },
    });
    expect(violations.map((v) => [v.id, v.nodes[0]?.html])).toEqual([]);
  });
});
