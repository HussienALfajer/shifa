// Slice A-05-15's contract check (screen contract sections «دوري», «إعدادات الدور», «الشاشات»,
// checked against the built API before coding): every answer the page tests use parses with the
// contract's own schema, and each route the screens call exists in the generated client.
import {
  QueueBranchSettingsResult,
  QueueDoctorSettingResult,
  QueueMine,
  QueueScreenList,
  QueueScreenResult,
  QueueSettings,
  queueBranchSettingsUpdate,
  queueDoctorSettingUpdate,
  queueMine,
  queueScreenCreate,
  queueScreenPair,
  queueScreenRevoke,
  queueScreens,
  queueScreenTest,
  queueScreenUpdate,
  queueSettings,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { at, samerCard } from './a05-board-support.ts';
import { mine, screen, settings, UNPAIRED, UPSTAIRS } from './a05d-support.ts';

describe('the answers parse with the contracts', () => {
  it('GET /queue/mine: live, no shift with the next, ended', () => {
    expect(QueueMine.safeParse(mine()).success).toBe(true);
    const next = { start: at('17:00'), end: at('21:00'), mode: 'queue' as const, bookedCount: 14 };
    expect(QueueMine.safeParse(mine({ card: null, nextOccurrence: next })).success).toBe(true);
    const ended = samerCard({ state: 'ended', inRoom: null, waiting: [] });
    expect(QueueMine.safeParse(mine({ card: ended })).success).toBe(true);
  });

  it('the settings and their saves', () => {
    expect(QueueSettings.safeParse(settings()).success).toBe(true);
    expect(QueueSettings.safeParse(settings({ doctors: [], updatedAt: null })).success).toBe(true);
    const updatedAt = '2026-12-03T08:00:00.000Z';
    expect(
      QueueDoctorSettingResult.safeParse({
        doctor: settings().doctors[0],
        appliesFrom: updatedAt,
        updatedAt,
      }).success,
    ).toBe(true);
    expect(
      QueueBranchSettingsResult.safeParse({
        branch: { ticketWidth: '58', ticketLabel: 'room' },
        updatedAt,
      }).success,
    ).toBe(true);
  });

  it('the screens: list, create, pair', () => {
    expect(QueueScreenList.safeParse({ items: [screen(), UPSTAIRS, UNPAIRED] }).success).toBe(true);
    expect(QueueScreenResult.safeParse({ screen: UNPAIRED }).success).toBe(true);
  });
});

describe('the routes the screens call', () => {
  it('match the contracts', () => {
    const routes = [
      queueMine,
      queueSettings,
      queueDoctorSettingUpdate,
      queueBranchSettingsUpdate,
      queueScreens,
      queueScreenCreate,
      queueScreenUpdate,
      queueScreenPair,
      queueScreenRevoke,
      queueScreenTest,
    ].map((c) => `${c.method} ${c.path}`);
    expect(routes).toEqual([
      'GET /queue/mine',
      'GET /queue/settings',
      'PATCH /queue/settings/doctors/:memberId',
      'PATCH /queue/settings/branch/:branchId',
      'GET /queue/screens',
      'POST /queue/screens',
      'PATCH /queue/screens/:id',
      'POST /queue/screens/:id/pair',
      'POST /queue/screens/:id/revoke',
      'POST /queue/screens/:id/test',
    ]);
  });
});
