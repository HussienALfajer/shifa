// The clinical tables of the classification (spec A-07; slices from A-07-02), apart from
// classification.ts to keep that file within the length limit; it spreads them in. Every one is a
// tenant table (a clinical record is always tenant data) but the platform lists' two (A-07-04).
import type { TableClassification } from './classification.ts';
import {
  ATTACHMENT_ACCESS,
  DOCUMENT_ACCESS,
  PLAN_ACCESS,
  RELEASE_ACCESS,
  VISIT_ACCESS,
} from './classification-patient-app.ts';

export const CLINICAL_TABLES = {
  // A-07-02: visits, their note by section (updated in place while a draft), the texts a save
  // replaced (append-only) and the command ids of clinical writes (append-only).
  visit: { kind: 'tenant', roleAccess: VISIT_ACCESS },
  visit_section: { kind: 'tenant' },
  visit_section_revision: { kind: 'tenant', access: 'append-only' },
  clinical_command: { kind: 'tenant', access: 'append-only' },
  // A-07-03: vitals (corrected in place while the visit is a draft), the values a correction
  // replaced (append-only), the clinic's reference ranges and its clinical settings row.
  vital_set: { kind: 'tenant' },
  vital_set_revision: { kind: 'tenant', access: 'append-only' },
  vital_range: { kind: 'tenant' },
  clinical_setup: { kind: 'tenant' },
  // A-07-04: a visit's diagnoses, what a change or removal replaced (append-only), the chart's
  // problem list and a doctor's favourites.
  visit_diagnosis: { kind: 'tenant' },
  visit_diagnosis_revision: { kind: 'tenant', access: 'append-only' },
  chart_problem: { kind: 'tenant' },
  doctor_diagnosis_favourite: { kind: 'tenant' },
  // A-07-05: the chart's history (changed in place, ended, never deleted), what a change replaced
  // and each review of it (both append-only).
  history_item: { kind: 'tenant' },
  history_item_revision: { kind: 'tenant', access: 'append-only' },
  history_review: { kind: 'tenant', access: 'append-only' },
  // A-07-06: the follow-ups booked from a visit (append-only), and «عباراتي», the clinical record's
  // person-level tables: a doctor's own phrases and the platform phrases they hid.
  visit_follow_up: { kind: 'tenant', access: 'append-only' },
  // A-09-03: the follow-up a doctor picked, booked or not (append-only).
  visit_follow_up_plan: { kind: 'tenant', access: 'append-only' },
  // A-07-07: what a visit was signed with (its services, and its vitals and diagnoses as records),
  // its addenda (all append-only) and the notice of one to the visit's doctor, marked seen.
  visit_service: { kind: 'tenant', access: 'append-only' },
  visit_observation: { kind: 'tenant', access: 'append-only' },
  visit_condition: { kind: 'tenant', access: 'append-only' },
  visit_addendum: { kind: 'tenant', access: 'append-only' },
  visit_addendum_notice: { kind: 'tenant' },
  // A-07-09: the chart's attachments: corrected and hidden in place, never deleted
  attachment: { kind: 'tenant', roleAccess: ATTACHMENT_ACCESS },
  // A-08-02: the clinic's own drugs, archived and never deleted, and a doctor's favourite drugs
  clinic_drug: { kind: 'tenant' },
  doctor_drug_favourite: { kind: 'tenant' },
  // A-08-02: what documents are printed with: the letterhead, a branch's words, the layouts by
  // version (written once), and each doctor's own title, signature and stamp
  clinic_branding: { kind: 'tenant' },
  branch_branding: { kind: 'tenant' },
  print_layout: { kind: 'tenant' },
  doctor_print_profile: { kind: 'tenant' },
  // A-08-03: a visit's prescriptions and their lines (closed by a guard once issued), a doctor's
  // templates, the issued documents (a guard lets them be cancelled and moved only) and the
  // counter of their numbers
  prescription: { kind: 'tenant' },
  prescription_line: { kind: 'tenant' },
  prescription_template: { kind: 'tenant' },
  clinical_document: { kind: 'tenant', roleAccess: DOCUMENT_ACCESS },
  document_counter: { kind: 'tenant' },
  // A-08-04: the PDF kept with an issued document (named once, by a guard), and its prints
  document_pdf: { kind: 'tenant' },
  document_print: { kind: 'tenant', access: 'append-only' },
  // A-08-05: a doctor's reports while they are written (closed by a guard once issued), the plan
  // bundles, and what applying one added to a visit
  report_draft: { kind: 'tenant' },
  plan_bundle: { kind: 'tenant' },
  plan_bundle_application: { kind: 'tenant' },
  // A-11b-03: what the clinic lets the patient see of its papers, files and visit summaries, each
  // version of it (a summary's words are here only), and the owner's settings of the patient app.
  // All three are the clinic's own and leave with it in A-12's full export (ADR-0062).
  patient_release: { kind: 'tenant', roleAccess: RELEASE_ACCESS },
  patient_release_version: { kind: 'tenant', access: 'append-only' },
  patient_app_setup: { kind: 'tenant' },
  // B-01-02: every event of the dental chart (append-only; a trigger refuses a change to everyone),
  // and each member's favourites bar.
  tooth_event: { kind: 'tenant', access: 'append-only' },
  dental_favourite: { kind: 'tenant' },
  // B-01-03: which chart each visit's teeth came from, at a merge of two charts.
  tooth_merge: { kind: 'tenant', access: 'append-only' },
  // B-02-02: a dental plan and its treatments, the versions offered of it with their frozen terms, and
  // what the patient answered (the last four append-only; triggers refuse a change to everyone).
  dental_plan: { kind: 'tenant', roleAccess: PLAN_ACCESS },
  dental_plan_item: { kind: 'tenant' },
  dental_offer: { kind: 'tenant', access: 'append-only' },
  dental_offer_item: { kind: 'tenant', access: 'append-only' },
  dental_answer: { kind: 'tenant', access: 'append-only' },
  dental_answer_item: { kind: 'tenant', access: 'append-only' },
  // B-02-04: which answers came from the patient's app and who followed them up (a guard lets that be
  // written once and nothing else), and the appointments booked for treatments (append-only).
  dental_app_answer: { kind: 'tenant' },
  dental_item_booking: { kind: 'tenant', access: 'append-only' },
  // B-02-07: the treatments carried out with the records of the chart they are made of, the lines
  // they are charged by, and «حسابات تحتاج مراجعة» (guards let each move one way; none is deleted).
  dental_done: { kind: 'tenant' },
  dental_done_record: { kind: 'tenant' },
  dental_charge: { kind: 'tenant' },
  dental_review: { kind: 'tenant' },
  // B-02-09: the clinic's own texts of consents, a consent (a trigger keeps what it says and every act
  // on it) with the treatments it names, and how the consent of a work stood when it was done
  consent_text: { kind: 'tenant', access: 'append-only' },
  dental_consent: { kind: 'tenant' },
  dental_consent_item: { kind: 'tenant', access: 'append-only' },
  dental_done_consent: { kind: 'tenant', access: 'append-only' },
  doctor_phrase: {
    kind: 'global',
    reason:
      'a doctor’s own phrases across their clinics (A-07 criterion 41, gap 11): only text the doctor typed for themselves; readable and writable only as app.user_id, whatever the clinic; no other role reads it',
  },
  doctor_hidden_phrase: {
    kind: 'global',
    reason:
      'the platform phrases a doctor hid from their own suggestions (A-07 criterion 41): user id and phrase id; readable and writable only as app.user_id; no other role reads it',
  },
  // A-07-04: what the super admin decided about the platform's clinical lists; the lists' content
  // is code. shifa_app reads which version is live and its review, not who decided or why.
  clinical_list_review: {
    kind: 'global',
    reason:
      'the clinical review of a version of a platform list (A-07 criterion 60): list, version, reviewer’s name, date and note; no clinic data; never changed or deleted',
    roleAccess: {
      clinical_list_review_platform_read:
        'the super admin sees each version’s review, in clinical list actions (A-07 criterion 60)',
      clinical_list_review_platform_record:
        'shifa_platform records a review only in clinical_list.reviewed, as its own recorder, stamped now (A-07 criterion 60)',
    },
  },
  clinical_list_change: {
    kind: 'global',
    reason:
      'each enabling and hiding of a platform list for every clinic (A-07 criterion 60): list, version, reason and the super admin; no clinic data; never changed or deleted',
    roleAccess: {
      clinical_list_change_platform_read:
        'the super admin sees each list’s state and history, in clinical list actions (A-07 criterion 60)',
      clinical_list_change_platform_write:
        'shifa_platform enables only a reviewed version in clinical_list.enabled and hides only in clinical_list.hidden, as itself, stamped now (A-07 criterion 60)',
    },
  },
} satisfies TableClassification;
