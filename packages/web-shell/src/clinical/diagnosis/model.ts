// What the diagnosis picker shows (slice A-07-12; spec A-07 criteria 11, 12, 37, 39, 40), pure: a
// diagnosis' name, whether two are the same one, and the groups before and after typing. The list
// is searched by the server only; one's own favourites and recent ones are matched here.
import type { Schemas } from '@shifa/api-client-ts';
import { DIAGNOSIS_RULES, foldArabic, matchesWordStart } from '@shifa/contracts';
import type { GroupedPickerGroup, GroupedPickerOption } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import type { Visit } from '../data.ts';
import { type ClinicalText, SIDE_WORD } from '../text.ts';

export type Diagnosis = Visit['diagnoses'][number];
export type NamedDiagnosis = Schemas['NamedDiagnosis'];
export type DiagnosisStart = Schemas['DiagnosisStart'];
export type Problem = Schemas['Problem'];
export type SearchItem = Schemas['DiagnosisSearchItem'];

export const nameOf = (d: NamedDiagnosis): string => d.list?.nameAr ?? d.text ?? '';

/** The code, or the name as written but for its spelling (the server's own rule of a duplicate). */
export const keyOf = (d: NamedDiagnosis): string =>
  d.list ? `code:${d.list.code}` : `text:${foldArabic(d.text ?? '').trim()}`;

export const isSame = (a: NamedDiagnosis, b: NamedDiagnosis) =>
  keyOf(a) === keyOf(b) || foldArabic(nameOf(a)).trim() === foldArabic(nameOf(b)).trim();

export const named = (d: NamedDiagnosis): NamedDiagnosis => ({
  kind: d.kind,
  list: d.list,
  text: d.text,
});

export const freeText = (text: string): NamedDiagnosis => ({
  kind: 'free_text',
  list: null,
  text,
});

/** One's own names, by the start of a word of either name or by the code. */
function matches(d: NamedDiagnosis, query: string): boolean {
  const latin = query.toLowerCase();
  return (
    matchesWordStart(nameOf(d), query) ||
    d.list?.code.toLowerCase().startsWith(latin) === true ||
    d.list?.nameEn.toLowerCase().includes(latin) === true
  );
}

/** What an option adds: a problem of the chart brings its side and how sure it is. */
export interface Offer {
  diagnosis: NamedDiagnosis;
  laterality: Diagnosis['laterality'];
  certainty: Diagnosis['certainty'];
}

export const offerOf = (d: NamedDiagnosis): Offer => ({
  diagnosis: named(d),
  laterality: null,
  certainty: 'confirmed',
});

export interface Shown {
  groups: GroupedPickerGroup[];
  /** What each option stands for, by group and value. */
  of: ReadonlyMap<string, Offer>;
}

export const optionKey = (groupId: string, value: string) => `${groupId}/${value}`;

export function shownGroups({
  text,
  start,
  query,
  found,
  inVisit,
  offline = false,
}: {
  text: ClinicalText;
  start: DiagnosisStart | undefined;
  /** Trimmed. */
  query: string;
  /** What the list search answered; null when none ran. */
  found: readonly SearchItem[] | null;
  /** The visit's, and those that wait on the device for it. */
  inVisit: readonly NamedDiagnosis[];
  /** Without a connection: one's own come from the last read. */
  offline?: boolean;
}): Shown {
  const of = new Map<string, Offer>();
  const favourites = start?.favourites ?? [];
  const option = (
    group: string,
    d: NamedDiagnosis,
    extra: Partial<GroupedPickerOption> = {},
  ): GroupedPickerOption => {
    const value = extra.value ?? keyOf(d);
    of.set(optionKey(group, value), offerOf(d));
    const there = inVisit.some((v) => isSame(v, d));
    const favourite = group !== 'favourites' && favourites.some((f) => isSame(f, d));
    return {
      value,
      label: nameOf(d),
      ...(d.list ? { code: d.list.code, latin: d.list.nameEn } : {}),
      ...(d.list ? {} : { note: text('diagnosisFreeText') }),
      ...extra,
      badges: [
        ...(there
          ? [{ label: text('diagnosisInVisit'), tone: 'neutral' as const, icon: 'check' as const }]
          : []),
        ...(favourite ? [{ label: text('diagnosisGroupFavourites'), tone: 'brand' as const }] : []),
      ],
      ...(there ? { disabled: true, disabledReason: text('diagnosisInVisitWhy') } : {}),
    };
  };
  const own = (list: readonly NamedDiagnosis[]) =>
    query === ''
      ? list
      : // The list's own come back from its search; free texts never do.
        list.filter((d) => (found === null || d.list === null) && matches(d, query));
  // By its own id: the right ear and the left one are two problems of one diagnosis.
  const problem = (p: Problem): GroupedPickerOption => {
    const { laterality, certainty } = p.diagnosis;
    const shown = option('problems', p.diagnosis, {
      value: p.id,
      note: [
        ...(laterality === null ? [] : [text(SIDE_WORD[laterality])]),
        ...(certainty === 'provisional' ? [text('diagnosisProvisional')] : []),
        text('diagnosisSince', { date: fullDate(p.since) }),
      ].join(' · '),
    });
    of.set(optionKey('problems', p.id), { diagnosis: named(p.diagnosis), laterality, certainty });
    return shown;
  };
  const groups: GroupedPickerGroup[] = [
    {
      id: 'problems',
      title: text('diagnosisGroupProblems'),
      options: (query === '' ? (start?.problems ?? []) : []).map(problem),
    },
    {
      id: 'favourites',
      title: text(offline ? 'diagnosisGroupFavouritesDevice' : 'diagnosisGroupFavourites'),
      options: own(favourites).map((d) => option('favourites', d)),
    },
    {
      id: 'recent',
      title: text(offline ? 'diagnosisGroupRecentDevice' : 'diagnosisGroupRecent'),
      options: own(start?.recent ?? [])
        .filter((d) => query === '' || !favourites.some((f) => isSame(f, d)))
        .map((d) => option('recent', d)),
    },
    {
      id: 'list',
      title: text('diagnosisGroupList', { count: found?.length ?? 0 }),
      options: (found ?? []).map((item) =>
        option(
          'list',
          { kind: 'list', list: listItem(item), text: null },
          {
            match: item.match
              .filter((m) => m.field === 'nameAr')
              .map(({ start: from, end }) => ({ start: from, end })),
            ...(item.lateral ? { note: text('diagnosisLateral') } : {}),
          },
        ),
      ),
    },
  ];
  return { groups, of };
}

const listItem = (item: SearchItem): NonNullable<NamedDiagnosis['list']> => ({
  codeSystem: item.codeSystem,
  codeVersion: item.codeVersion,
  code: item.code,
  nameAr: item.nameAr,
  nameEn: item.nameEn,
  listVersion: item.listVersion,
  lateral: item.lateral,
});

/** Added now: first among the recent ones, once, as the server will answer it next time. */
export const withRecent = (start: DiagnosisStart, d: NamedDiagnosis): DiagnosisStart => ({
  ...start,
  recent: [named(d), ...start.recent.filter((r) => keyOf(r) !== keyOf(d))].slice(
    0,
    DIAGNOSIS_RULES.recentMax,
  ),
});
