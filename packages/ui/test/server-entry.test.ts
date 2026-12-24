// '@shifa/ui/server' (slice A-11a-03) is drawn on the server: no module it reaches imports UI SDK or
// takes anything but types from React, and its components render to HTML without a browser.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as server from '../src/server.ts';
import { DOCTORS } from './fixtures.ts';

const src = join(import.meta.dirname, '..', 'src');

/** Every module reached from `file`, with its source. */
function reached(file: string, seen = new Map<string, string>()): Map<string, string> {
  if (seen.has(file)) return seen;
  const text = readFileSync(file, 'utf8');
  seen.set(file, text);
  for (const [, path] of text.matchAll(/^(?:import|export)[^;]*?from '(\.[^']+)';/gm)) {
    if (path !== undefined) reached(join(dirname(file), path), seen);
  }
  return seen;
}

describe('the server entry', () => {
  it('reaches no UI SDK and takes only types from React', () => {
    const bad = [...reached(join(src, 'server.ts'))].filter(
      ([, text]) =>
        text.includes("from '@ui-sdk/") || /^import (?!type)[^;]*from 'react';/m.test(text),
    );
    expect(bad.map(([file]) => file.slice(src.length))).toEqual([]);
  });

  it('draws a doctor, a time and a map box without a browser', () => {
    const name = DOCTORS[0]?.name ?? '';
    const card = renderToStaticMarkup(
      createElement(server.DoctorCard, {
        name,
        specialty: 'طب عام',
        verified: 'موثّق',
        next: { label: 'أقرب موعد', value: '09:15' },
      }),
    );
    expect(card).toContain(name);
    expect(card).toContain('موثّق');
    expect(card).toContain('09:15');
    expect(renderToStaticMarkup(createElement(server.TimeButton, { time: '09:15' }))).not.toContain(
      '<button',
    );
    expect(renderToStaticMarkup(createElement(server.MapBox, { label: 'خريطة' }))).not.toContain(
      'OpenStreetMap',
    );
  });
});
