// The owner's link shown once on a clinic's page (A-01-10 checkpoint 3; src/admin/link-shown.tsx).
import type { Scenario, Sheet } from '../../scenario.ts';
import { local } from '../../world.ts';
import { ACTIVE_OWNER, EXPIRED_CLINIC, PENDING_CLINIC } from '../../world-admin.ts';
import { newLink } from './clinic.ts';

const at = (id: string) => `/clinics/${id}`;
const linkState = (s: Omit<Scenario, 'path'>): Scenario => ({ path: at(EXPIRED_CLINIC), ...s });

export const linkShownSheet: Sheet = {
  id: 'LinkShown',
  title: 'رابط المالك مرة واحدة',
  route: '/clinics/:id',
  note: 'The owner’s link, shown once: the copy field with copy and WhatsApp and the expiry, the QR code for an owner who is present; a setup link or an invitation (a phone with an account); copied (or refused by the browser); the question before leaving it uncopied, stayed or left.',
  code: ['admin/link-shown.tsx'],
  scenarios: [
    linkState({ id: 'Setup', title: 'رابط إعداد', steps: newLink }),
    {
      id: 'Invitation',
      title: 'رابط دعوة (للرقم حساب)',
      path: at(PENDING_CLINIC),
      steps: [
        { press: 'ownerFixPhone' },
        { fill: 'ownerFixPhoneField', value: local(ACTIVE_OWNER.phone) },
        { press: 'ownerFixPhoneAction' },
        { until: 'linkInvitation' },
      ],
    },
    linkState({
      id: 'Copied',
      title: 'نُسخ الرابط',
      clipboard: 'copied',
      steps: [...newLink, { press: 'linkCopy' }, { until: 'linkCopied' }],
    }),
    linkState({
      id: 'CopyRefused',
      title: 'المتصفح رفض النسخ: انسخه بنفسك',
      clipboard: 'refused',
      steps: [...newLink, { press: 'linkCopy' }, { until: 'linkRefused' }],
    }),
    linkState({
      id: 'LeaveAfterCopy',
      title: 'المغادرة بعد النسخ: دون سؤال',
      clipboard: 'copied',
      steps: [
        ...newLink,
        { press: 'linkCopy' },
        { until: 'linkCopied' },
        { press: 'navClinics' },
        { until: 'clinicsText' },
      ],
    }),
    linkState({
      id: 'LeaveAsk',
      title: 'المغادرة قبل النسخ: سؤال',
      overlay: true,
      steps: [...newLink, { press: 'navClinics' }, { until: 'linkLeaveTitle' }],
    }),
    linkState({
      id: 'Stayed',
      title: 'البقاء: الرابط ما زال ظاهرًا',
      steps: [...newLink, { press: 'navClinics' }, { press: 'linkLeaveStay' }, { wait: 600 }],
    }),
    linkState({
      id: 'Left',
      title: 'المغادرة دون نسخ: العيادات',
      steps: [
        ...newLink,
        { press: 'navClinics' },
        { press: 'linkLeaveGo' },
        { until: 'clinicsText' },
      ],
    }),
  ],
};
