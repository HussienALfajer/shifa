// A member of several clinics helped on a clinic's page of admin web (/clinics/:id, ADR-0069): the
// second factor reset by the person's phone and a reason (src/admin/member-help.tsx).
import type { Scenario, Sheet, Step } from '../../scenario.ts';
import { fail } from '../../server.ts';
import { local } from '../../world.ts';
import {
  ACTIVE_CLINIC,
  FREE_OWNER,
  LEFT_MEMBER_PHONE,
  PLAIN_MEMBER_PHONE,
  SHARED_MEMBER_PHONE,
} from '../../world-admin.ts';

const PATH = `/clinics/${ACTIVE_CLINIC}`;
const MEMBER = 'POST /platform/clinics/:id/members/reset-mfa';
const help: Step = { press: 'memberHelpOpen' };
const member = (phone: string): Step => ({ fill: 'memberHelpPhone', value: phone });
const send: Step = { press: 'ownerResetMfaAction', within: '[role="dialog"]' };
const reset: readonly Step[] = [
  { check: 'فقد هاتفه أو كلمة مروره', within: '[role="dialog"]' },
  send,
];
const SHARED = local(SHARED_MEMBER_PHONE);
const dialog = (s: Omit<Scenario, 'path'>): Scenario => ({ path: PATH, overlay: true, ...s });

export const memberHelpSheet: Sheet = {
  id: 'MemberHelp',
  title: 'إعادة ضبط التحقق لعضو',
  route: '/clinics/:id',
  note: 'A member whose account is in several clinics, helped by their phone and a reason: the dialog, no number and no reason, sending; the server’s refusals (a phone it cannot read, nobody of this clinic, a deactivated member, no second factor), no network and a server error; done.',
  code: ['admin/member-help.tsx', 'admin/help-reason.tsx', 'admin/phone.ts'],
  scenarios: [
    dialog({ id: 'Open', title: 'النافذة', steps: [help] }),
    dialog({ id: 'Missing', title: 'لا رقم ولا سبب', steps: [help, send] }),
    dialog({
      id: 'Sending',
      title: 'جارٍ إعادة الضبط',
      answers: { [MEMBER]: 'hold' },
      steps: [help, member(SHARED), ...reset],
    }),
    dialog({
      id: 'Invalid',
      title: 'رفض الخادم: رقم غير صحيح',
      steps: [help, member('0912'), ...reset, { until: 'phoneInvalid' }],
    }),
    dialog({
      id: 'Nobody',
      title: 'لا عضو بهذا الرقم في العيادة',
      steps: [help, member(local(FREE_OWNER.phone)), ...reset, { until: 'memberHelpNobody' }],
    }),
    dialog({
      id: 'Left',
      title: 'عضو عطّلته العيادة',
      steps: [help, member(local(LEFT_MEMBER_PHONE)), ...reset, { until: 'memberHelpLeftTitle' }],
    }),
    dialog({
      id: 'NotEnrolled',
      title: 'لا تحقق على حسابه',
      steps: [help, member(local(PLAIN_MEMBER_PHONE)), ...reset, { until: 'memberHelpNoneTitle' }],
    }),
    dialog({
      id: 'Offline',
      title: 'لم يصل الرد',
      answers: { [MEMBER]: ['offline'] },
      steps: [help, member(SHARED), ...reset, { until: 'memberHelpUnknownText' }],
    }),
    dialog({
      id: 'ServerError',
      title: 'خطأ في الخادم',
      answers: { [MEMBER]: [fail(500, 'internal_error')] },
      steps: [help, member(SHARED), ...reset, { until: 'actionFailedTitle' }],
    }),
    {
      id: 'Done',
      title: 'أُعيد الضبط',
      path: PATH,
      steps: [help, member(SHARED), ...reset, { until: 'memberHelpDoneText' }],
    },
  ],
};
