// The few messages the API answers by itself in A-09-02 (Arabic, as every product text): the
// opt-out's one confirmation, the owner's trial, and the platform's one reply to a proven phone,
// which names the action and whom to turn to when it was not asked for (spec A-09 criterion 25).
// None holds a link, a code, a number or a patient's name.
import { OPT_IN_KEYWORD } from '@shifa/contracts';
import type { ProofPurpose } from '@shifa/db';

export const optedOutText = (clinicName: string): string =>
  `أوقفنا رسائل ${clinicName} إلى هذا الرقم. لتفعيلها من جديد أرسل: ${OPT_IN_KEYWORD}`;

/** `sample`: a booking's message in the clinic's own words, of a made-up patient. */
export const trialText = (clinicName: string, sample: string): string =>
  `رسالة تجربة من ${clinicName}. هكذا تصل رسالة الحجز إلى مرضاك:\n\n${sample}`;

const PROVEN: Record<ProofPurpose, string> = {
  patient_sign_in:
    'تم توثيق رقمك لتسجيل الدخول إلى تطبيق شفاء. إن لم تطلب ذلك فلا تُكمل، وأخبر عيادتك.',
  patient_phone: 'تم توثيق رقمك لنقل حساب مريض في شفاء إليه. إن لم تطلب ذلك فأخبر عيادتك فورًا.',
  patient_deletion:
    'تم توثيق رقمك لحذف حسابك في شفاء. إن لم تطلب ذلك فأخبر عيادتك فورًا، ويمكنك استعادة حسابك خلال مهلة الحذف.',
  web_deletion:
    'تم توثيق رقمك لحذف حسابك في شفاء. إن لم تطلب ذلك فأخبر عيادتك فورًا، ويمكنك استعادة حسابك خلال مهلة الحذف.',
  patient_session: 'تم توثيق رقمك لحسابك المفتوح في تطبيق شفاء. إن لم تطلب ذلك فأخبر عيادتك فورًا.',
  staff_phone: 'تم توثيق رقمك في حسابك على شفاء. إن لم تطلب ذلك فأخبر مالك العيادة.',
  staff_password:
    'وصل طلب تعيين كلمة مرور جديدة لحسابك على شفاء من هذا الرقم. إن لم تطلب ذلك فأخبر مالك العيادة فورًا.',
};

export const provenText = (purpose: ProofPurpose): string => PROVEN[purpose];
