// The freeze of published template versions (CLN-28): `frozen.json` holds each version's content
// hash and each linkId's meaning, committed when it is published. A published entry never changes:
// a new content is a new version, a new meaning is a new linkId.
import { createHash } from 'node:crypto';
import { LINK_IDS, type TemplateDefinition, templateRef } from '../src/index.ts';

/** JSON with object keys sorted, so the hash follows the content only. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export const hashOf = (template: TemplateDefinition): string =>
  createHash('sha256').update(canonical(template)).digest('hex');

/** What breaks the freeze: changed, removed or unfrozen versions and linkIds. */
export function frozenProblems(
  templates: readonly TemplateDefinition[],
  frozen: Readonly<Record<string, string>>,
  meanings: Readonly<Record<string, string>> = LINK_IDS,
): string[] {
  const problems: string[] = [];
  const refs = new Set(templates.map(templateRef));
  for (const template of templates) {
    const ref = templateRef(template);
    const held = frozen[ref];
    if (held === undefined) problems.push(`${ref}: not frozen (add its hash to frozen.json)`);
    else if (held !== hashOf(template)) problems.push(`${ref}: content changed after publishing`);
  }
  for (const [key, held] of Object.entries(frozen)) {
    if (!key.startsWith('linkId:')) {
      if (!refs.has(key)) problems.push(`${key}: a published version was removed`);
      continue;
    }
    const linkId = key.slice('linkId:'.length);
    if (meanings[linkId] === undefined) problems.push(`linkId ${linkId}: removed`);
    else if (meanings[linkId] !== held) {
      problems.push(`linkId ${linkId}: reused with a new meaning`);
    }
  }
  return problems;
}
