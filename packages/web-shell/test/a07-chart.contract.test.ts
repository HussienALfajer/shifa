// Slice A-07-13's contract check: every answer the chart's and the history's tests use parses with
// the contract's own schema, so a contract change breaks the fixture.
import {
  AllergenList,
  ChartSummary,
  ChartTimeline,
  HistoryItem,
  HistoryReviewResult,
  HistoryRevisions,
  NoKnownAllergyResult,
  PatientAlerts,
  PatientHistory,
  VisitBrief,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  ALLERGENS_API,
  alerts,
  BRIEF,
  CHIP,
  history,
  NONE_KNOWN,
  NOT_RECORDED,
  NOTHING,
  OLD_PILL,
  REVIEWED,
  REVISIONS,
  recordApi,
  summary,
  timeline,
} from './a07-chart-support.ts';

describe('the answers parse with the contracts', () => {
  it.each([
    ['the alerts', PatientAlerts, alerts([CHIP, NOT_RECORDED])],
    ['the summary', ChartSummary, summary()],
    ['the timeline', ChartTimeline, timeline()],
    ['the history', PatientHistory, history()],
    ['no history', PatientHistory, NOTHING],
    ['an ended item', HistoryItem, OLD_PILL],
    ['what an item was', HistoryRevisions, REVISIONS],
    ['the statement of no allergy', NoKnownAllergyResult, NONE_KNOWN],
    ['the review', HistoryReviewResult, REVIEWED],
    ['a visit in its row', VisitBrief, BRIEF],
  ] as const)('%s', (_, schema, value) => {
    expect(schema.safeParse(value).error?.issues).toBeUndefined();
  });

  it('the common agents', async () => {
    const answer = recordApi().answers[ALLERGENS_API]?.(undefined, new URL('http://shell.test/'));
    expect(AllergenList.safeParse(await (await answer)?.json()).success).toBe(true);
  });
});
