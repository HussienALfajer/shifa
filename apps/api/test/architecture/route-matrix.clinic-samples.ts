// The route matrix's samples of the clinic's billing (A-06) and clinical (A-07) routes in one, so
// route-matrix.expected.ts stays under the file-length limit as contexts are added.
import { BILLING_SAMPLES } from './route-matrix.billing.ts';
import { CLINICAL_SAMPLES } from './route-matrix.clinical.ts';
import { COMMISSION_SAMPLES } from './route-matrix.commissions.ts';
import type { Sample } from './route-matrix.expected.ts';
import { EXPORT_SAMPLES } from './route-matrix.exports.ts';
import { FILE_SAMPLES } from './route-matrix.files.ts';
import { MESSAGING_SAMPLES } from './route-matrix.messaging.ts';
import { MONEY_REPORT_SAMPLES } from './route-matrix.money-reports.ts';
import { ONLINE_SAMPLES } from './route-matrix.online.ts';
import { PLAN_SAMPLES } from './route-matrix.plans.ts';
import { PRESCRIPTION_SAMPLES } from './route-matrix.prescriptions.ts';
import { PUBLIC_SAMPLES } from './route-matrix.public.ts';
import { RELEASE_SAMPLES } from './route-matrix.releases.ts';
import { REPORT_SAMPLES } from './route-matrix.reports.ts';
import { VOICE_SAMPLES } from './route-matrix.voice.ts';

export const CLINIC_SAMPLES: Readonly<Record<string, Sample>> = {
  ...BILLING_SAMPLES,
  ...CLINICAL_SAMPLES,
  ...PRESCRIPTION_SAMPLES,
  ...REPORT_SAMPLES,
  ...PLAN_SAMPLES,
  ...RELEASE_SAMPLES,
  ...MONEY_REPORT_SAMPLES,
  ...COMMISSION_SAMPLES,
  ...EXPORT_SAMPLES,
  ...FILE_SAMPLES,
  ...MESSAGING_SAMPLES,
  ...VOICE_SAMPLES,
  ...PUBLIC_SAMPLES,
  ...ONLINE_SAMPLES,
};
