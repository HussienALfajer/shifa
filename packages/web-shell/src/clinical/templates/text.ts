// The words of «قوالبي وباقاتي», a bundle on a visit and «أدوية العيادة» (slice A-08-07): the
// `templates` namespace of @shifa/i18n, and what a bundle holds in a line.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import type { TemplatesKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { dayIn, fullDate, todayIn } from '../../appointments/time.ts';
import { drugsCount, type RxText } from '../prescription/text.ts';
import type { BundleParts, FollowUpAfter } from './model.ts';

export type TemplateText = (key: TemplatesKey, values?: Record<string, unknown>) => string;

export function useTemplateText(): TemplateText {
  const { t } = useTranslation('templates');
  return (key, values) => t(key, values ?? {});
}

/** «بعد أسبوع». */
export const AFTER_WORD: Readonly<Record<FollowUpAfter, TemplatesKey>> = {
  '1w': 'after1w',
  '2w': 'after2w',
  '1m': 'after1m',
  '3m': 'after3m',
};

/** «تشخيص · 3 أدوية · نصائح · متابعة بعد أسبوع». */
export function partsWords(text: TemplateText, rx: RxText, parts: BundleParts): string {
  const { diagnoses, lines, advice, followUp } = parts;
  return [
    ...(diagnoses.length > 0 ? [text('partDiagnoses', { count: diagnoses.length })] : []),
    ...(lines.length > 0 ? [drugsCount(rx, lines.length)] : []),
    ...(advice !== null ? [text('partAdvice')] : []),
    ...(followUp !== null ? [text('partFollowUp', { after: text(AFTER_WORD[followUp]) })] : []),
  ].join(' · ');
}

/** «استُعمل 23 مرة · آخرها اليوم». */
export function usedWords(
  text: TemplateText,
  what: 'template' | 'bundle',
  { useCount, lastUsedAt }: { useCount: number; lastUsedAt: string | null },
): string {
  const used = text(what === 'bundle' ? 'bundleUsed' : 'templateUsed', { count: useCount });
  if (lastUsedAt === null || useCount === 0) return used;
  const day = dayIn(lastUsedAt, DEFAULT_TIME_ZONE);
  const date = day === todayIn(DEFAULT_TIME_ZONE) ? text('today') : fullDate(day);
  return `${used} · ${text('lastUsed', { date })}`;
}
