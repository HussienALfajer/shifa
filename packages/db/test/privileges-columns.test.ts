// Column-level grants of the three application roles (A-01-01 review): privileges.test.ts reads
// table privileges, which do not show a column grant such as `GRANT SELECT (phone_e164) ON
// membership TO shifa_platform`. This file lists every column ACL entry an application role
// holds and compares it with the reviewed list, so such a grant fails here.
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { TABLE_CLASSIFICATION } from '../src/schema/classification.ts';
import { ensureWorkerDatabase, ownerDb } from '../test-harness/index.ts';
import { type Catalog, checkRlsPresence } from './architecture/rls-presence.ts';
import {
  EXPORT_COLUMN_GRANTS,
  MESSAGING_COLUMN_GRANTS,
  RELEASE_COLUMN_GRANTS,
} from './privileges.expected.ts';
import { ONLINE_COLUMN_GRANTS } from './privileges.online.ts';
import { PUBLIC_COLUMN_GRANTS } from './privileges.public.ts';

/** `role table.column PRIV`, sorted: every column-level grant to an application role. */
const EXPECTED_COLUMN_GRANTS = [
  'shifa_app account.account_id SELECT',
  'shifa_app account.created_at SELECT',
  'shifa_app account.id SELECT',
  'shifa_app account.provider_id SELECT',
  'shifa_app account.user_id SELECT',
  // A-02-07: the clinic reads seven columns of the announcements aimed at it; a person changes
  // only the version and time of their own dismissal
  'shifa_app announcement.body SELECT',
  'shifa_app announcement.ends_at SELECT',
  'shifa_app announcement.id SELECT',
  'shifa_app announcement.level SELECT',
  'shifa_app announcement.starts_at SELECT',
  'shifa_app announcement.target SELECT',
  'shifa_app announcement.version SELECT',
  'shifa_app announcement_dismissal.dismissed_at UPDATE',
  'shifa_app announcement_dismissal.updated_at UPDATE',
  'shifa_app announcement_dismissal.version UPDATE',
  // A-07-09: an attachment is corrected, hidden, restored, and follows its chart in a merge; its
  // file, uploader and time never change
  'shifa_app attachment.after_signing UPDATE',
  'shifa_app attachment.from_patient_id UPDATE',
  'shifa_app attachment.hidden_at UPDATE',
  'shifa_app attachment.hidden_by_member_id UPDATE',
  'shifa_app attachment.hidden_note UPDATE',
  'shifa_app attachment.hidden_reason UPDATE',
  'shifa_app attachment.paper_date UPDATE',
  'shifa_app attachment.patient_id UPDATE',
  'shifa_app attachment.teeth UPDATE',
  'shifa_app attachment.type UPDATE',
  'shifa_app attachment.updated_at UPDATE',
  'shifa_app attachment.updated_by UPDATE',
  'shifa_app attachment.version UPDATE',
  'shifa_app attachment.visit_id UPDATE',
  // A-08-02: a branch's own words
  'shifa_app branch_branding.footer UPDATE',
  'shifa_app branch_branding.second_line UPDATE',
  // A-08-02: the letterhead
  'shifa_app clinic_branding.footer UPDATE',
  'shifa_app clinic_branding.logo_file_id UPDATE',
  'shifa_app clinic_branding.printed_name UPDATE',
  'shifa_app clinic_branding.second_line UPDATE',
  'shifa_app clinic_branding.show_address UPDATE',
  'shifa_app clinic_branding.show_phones UPDATE',
  'shifa_app clinic_branding.updated_at UPDATE',
  'shifa_app clinic_branding.updated_by UPDATE',
  'shifa_app clinic_branding.version UPDATE',
  // A-08-02: a clinic drug is edited, archived and restored; who added it never changes
  'shifa_app clinic_drug.archived_at UPDATE',
  'shifa_app clinic_drug.form UPDATE',
  'shifa_app clinic_drug.group_key UPDATE',
  'shifa_app clinic_drug.match_key UPDATE',
  'shifa_app clinic_drug.name UPDATE',
  'shifa_app clinic_drug.strength UPDATE',
  'shifa_app clinic_drug.trade_name UPDATE',
  'shifa_app clinic_drug.updated_at UPDATE',
  'shifa_app clinic_drug.updated_by UPDATE',
  'shifa_app clinic_drug.version UPDATE',
  // A-08-03: an issued document is cancelled once, and moved by a chart merge (a guard)
  'shifa_app clinical_document.cancel_note UPDATE',
  'shifa_app clinical_document.cancel_reason UPDATE',
  'shifa_app clinical_document.cancelled_at UPDATE',
  'shifa_app clinical_document.cancelled_by UPDATE',
  'shifa_app clinical_document.from_patient_id UPDATE',
  'shifa_app clinical_document.patient_id UPDATE',
  'shifa_app clinical_document.recovered_at UPDATE',
  'shifa_app clinical_document.recovered_by UPDATE',
  'shifa_app clinical_document.state UPDATE',
  'shifa_app clinical_document.version UPDATE',
  // A-07-04: which version of a platform's clinical list is live, and its review
  'shifa_app clinical_list_change.action SELECT',
  'shifa_app clinical_list_change.list_key SELECT',
  'shifa_app clinical_list_change.seq SELECT',
  'shifa_app clinical_list_change.version SELECT',
  'shifa_app clinical_list_review.list_key SELECT',
  'shifa_app clinical_list_review.reviewed_on SELECT',
  'shifa_app clinical_list_review.reviewer_name SELECT',
  'shifa_app clinical_list_review.version SELECT',
  // B-01-02: a member's favourites bar of the dental chart
  'shifa_app dental_favourite.adult UPDATE',
  'shifa_app dental_favourite.child UPDATE',
  'shifa_app dental_favourite.updated_at UPDATE',
  // B-02-04: an answer of the app is followed up, and nothing else of it changes
  'shifa_app dental_app_answer.handled_at UPDATE',
  'shifa_app dental_app_answer.handled_by UPDATE',
  'shifa_app dental_app_answer.handled_command_id UPDATE',
  // B-02-07: taking work back, ending a charge and a row to review
  'shifa_app dental_charge.ended_at UPDATE',
  'shifa_app dental_charge.ended_how UPDATE',
  'shifa_app dental_charge.invoice_id UPDATE',
  'shifa_app dental_charge.line_id UPDATE',
  'shifa_app dental_charge.units UPDATE',
  // B-02-09: how a consent goes on; never what it names or says
  'shifa_app dental_consent.cancel_reason UPDATE',
  'shifa_app dental_consent.cancelled_at UPDATE',
  'shifa_app dental_consent.cancelled_by UPDATE',
  'shifa_app dental_consent.cancelled_on UPDATE',
  'shifa_app dental_consent.document_id UPDATE',
  'shifa_app dental_consent.from_patient_id UPDATE',
  'shifa_app dental_consent.hand_over_id UPDATE',
  'shifa_app dental_consent.left_at UPDATE',
  'shifa_app dental_consent.patient_id UPDATE',
  'shifa_app dental_consent.photo_id UPDATE',
  'shifa_app dental_consent.present_member_id UPDATE',
  'shifa_app dental_consent.said_at UPDATE',
  'shifa_app dental_consent.said_by UPDATE',
  'shifa_app dental_consent.said_on UPDATE',
  'shifa_app dental_consent.said_reason UPDATE',
  'shifa_app dental_consent.signature_file_id UPDATE',
  'shifa_app dental_consent.signed_at UPDATE',
  'shifa_app dental_consent.signed_on UPDATE',
  'shifa_app dental_consent.signer_name UPDATE',
  'shifa_app dental_consent.signer_reason UPDATE',
  'shifa_app dental_consent.signer_relation UPDATE',
  'shifa_app dental_consent.state UPDATE',
  'shifa_app dental_consent.updated_at UPDATE',
  'shifa_app dental_consent.version UPDATE',
  'shifa_app dental_done.how UPDATE',
  'shifa_app dental_done.plan_item_id UPDATE',
  'shifa_app dental_done.service_id UPDATE',
  'shifa_app dental_done.teeth UPDATE',
  'shifa_app dental_done.undone_at UPDATE',
  'shifa_app dental_done.units UPDATE',
  'shifa_app dental_done_record.done UPDATE',
  'shifa_app dental_done_record.held UPDATE',
  'shifa_app dental_review.ended_at UPDATE',
  'shifa_app dental_review.ended_by UPDATE',
  'shifa_app dental_review.ended_how UPDATE',
  'shifa_app dental_review.reason UPDATE',
  'shifa_app dental_review.units UPDATE',
  // B-02-02: a dental plan (its draft, its dentist, where it stands) and its treatments' answers
  'shifa_app dental_plan.answers_version UPDATE',
  'shifa_app dental_plan.dentist_member_id UPDATE',
  'shifa_app dental_plan.draft UPDATE',
  'shifa_app dental_plan.from_patient_id UPDATE',
  'shifa_app dental_plan.name UPDATE',
  'shifa_app dental_plan.offered UPDATE',
  'shifa_app dental_plan.patient_id UPDATE',
  'shifa_app dental_plan.stop_reason UPDATE',
  'shifa_app dental_plan.stopped_at UPDATE',
  'shifa_app dental_plan.stopped_by UPDATE',
  'shifa_app dental_plan.updated_at UPDATE',
  'shifa_app dental_plan.version UPDATE',
  'shifa_app dental_plan_item.answer UPDATE',
  'shifa_app dental_plan_item.cancel_reason UPDATE',
  'shifa_app dental_plan_item.cancelled_at UPDATE',
  'shifa_app dental_plan_item.cancelled_by UPDATE',
  'shifa_app dental_plan_item.done_on UPDATE',
  'shifa_app dental_plan_item.dropped_at UPDATE',
  'shifa_app dental_plan_item.offer_item_id UPDATE',
  'shifa_app dental_plan_item.phase UPDATE',
  'shifa_app dental_plan_item.position UPDATE',
  // A-08-02: a favourite drug's usual dose
  'shifa_app doctor_drug_favourite.dose UPDATE',
  'shifa_app doctor_drug_favourite.updated_at UPDATE',
  // A-08-02: a doctor's own title, number, pictures and signing choice
  'shifa_app doctor_print_profile.default_signing UPDATE',
  'shifa_app doctor_print_profile.licence UPDATE',
  'shifa_app doctor_print_profile.licence_kind UPDATE',
  'shifa_app doctor_print_profile.signature_clean UPDATE',
  'shifa_app doctor_print_profile.signature_file_id UPDATE',
  'shifa_app doctor_print_profile.specialty UPDATE',
  'shifa_app doctor_print_profile.stamp_clean UPDATE',
  'shifa_app doctor_print_profile.stamp_file_id UPDATE',
  'shifa_app doctor_print_profile.title UPDATE',
  'shifa_app doctor_print_profile.updated_at UPDATE',
  'shifa_app doctor_print_profile.version UPDATE',
  // A-08-03: the last document number of a kind and year only grows
  'shifa_app document_counter.last UPDATE',
  // A-08-04: the PDF kept with a document: tried again, then named once (a guard)
  'shifa_app document_pdf.attempts UPDATE',
  'shifa_app document_pdf.file_id UPDATE',
  'shifa_app document_pdf.next_attempt_at UPDATE',
  'shifa_app document_pdf.stored_at UPDATE',
  // A-06-07: an installment is retired once; a plan's version and down payment change in place
  'shifa_app installment.retired_at UPDATE',
  'shifa_app installment_plan.down_payment_minor UPDATE',
  'shifa_app installment_plan.paid_before_minor UPDATE',
  'shifa_app installment_plan.reminders_on UPDATE',
  'shifa_app installment_plan.updated_at UPDATE',
  'shifa_app installment_plan.updated_by UPDATE',
  'shifa_app installment_plan.version UPDATE',
  'shifa_app membership.display_name UPDATE',
  'shifa_app membership.last_active_at UPDATE',
  // A-02-07: the day of the member's last sign-in (members signed in per day)
  'shifa_app membership.last_sign_in_on UPDATE',
  // A-01-12: a pending member's phone corrected (OD-103; guarded by a trigger)
  'shifa_app membership.phone_e164 UPDATE',
  'shifa_app membership.status UPDATE',
  'shifa_app membership.updated_at UPDATE',
  // A-08-05: a doctor's plan bundle, and the undoing of one applied
  'shifa_app plan_bundle.advice UPDATE',
  'shifa_app plan_bundle.diagnoses UPDATE',
  'shifa_app plan_bundle.follow_up UPDATE',
  'shifa_app plan_bundle.last_used_at UPDATE',
  'shifa_app plan_bundle.lines UPDATE',
  'shifa_app plan_bundle.match_key UPDATE',
  'shifa_app plan_bundle.name UPDATE',
  'shifa_app plan_bundle.shared UPDATE',
  'shifa_app plan_bundle.updated_at UPDATE',
  'shifa_app plan_bundle.use_count UPDATE',
  'shifa_app plan_bundle.version UPDATE',
  'shifa_app plan_bundle_application.undone_at UPDATE',
  'shifa_app plan_bundle_application.undone_by UPDATE',
  // A-08-03: a prescription's draft, an acknowledgement kept with a line, a doctor's template
  'shifa_app prescription.advice UPDATE',
  'shifa_app prescription.document_id UPDATE',
  'shifa_app prescription.state UPDATE',
  'shifa_app prescription.updated_at UPDATE',
  'shifa_app prescription.updated_by UPDATE',
  'shifa_app prescription.version UPDATE',
  'shifa_app prescription_line.ack_at UPDATE',
  'shifa_app prescription_line.ack_by UPDATE',
  'shifa_app prescription_line.ack_item_ids UPDATE',
  'shifa_app prescription_line.ack_item_revisions UPDATE',
  'shifa_app prescription_line.ack_reason UPDATE',
  'shifa_app prescription_line.ack_state UPDATE',
  'shifa_app prescription_line.to_medications UPDATE',
  'shifa_app prescription_template.last_used_at UPDATE',
  'shifa_app prescription_template.lines UPDATE',
  'shifa_app prescription_template.match_key UPDATE',
  'shifa_app prescription_template.name UPDATE',
  'shifa_app prescription_template.updated_at UPDATE',
  'shifa_app prescription_template.use_count UPDATE',
  'shifa_app prescription_template.version UPDATE',
  // A-08-05: a report's draft, and its move by a chart merge
  'shifa_app report_draft.answers UPDATE',
  'shifa_app report_draft.document_id UPDATE',
  'shifa_app report_draft.patient_id UPDATE',
  'shifa_app report_draft.state UPDATE',
  'shifa_app report_draft.updated_at UPDATE',
  'shifa_app report_draft.updated_by UPDATE',
  'shifa_app report_draft.version UPDATE',
  // A-12-03: a report file is made, kept a day and let go
  'shifa_app report_file.attempts UPDATE',
  'shifa_app report_file.bytes UPDATE',
  'shifa_app report_file.expires_at UPDATE',
  'shifa_app report_file.file_id UPDATE',
  'shifa_app report_file.next_attempt_at UPDATE',
  'shifa_app report_file.state UPDATE',
  'shifa_app session.active_branch_id SELECT',
  'shifa_app session.active_tenant_id SELECT',
  'shifa_app session.created_at SELECT',
  'shifa_app session.expires_at SELECT',
  'shifa_app session.id SELECT',
  'shifa_app session.ip_address SELECT',
  'shifa_app session.last_active_at SELECT',
  'shifa_app session.updated_at SELECT',
  'shifa_app session.user_agent SELECT',
  'shifa_app session.user_id SELECT',
  // A-02-04: a clinic's own unlocked setting values, never `locked` (owner-approved)
  'shifa_app setting_value.set_at UPDATE',
  'shifa_app setting_value.set_by UPDATE',
  'shifa_app setting_value.value UPDATE',
  'shifa_app setup_link.replaced_at UPDATE',
  // A-07-08: a file is taken by what uses it
  'shifa_app stored_file.claimed_at UPDATE',
  // A-02-05: an owner ends an open support grant (restrictive policy: as `owner`, by themselves)
  'shifa_app support_access_grant.end_reason UPDATE',
  'shifa_app support_access_grant.ended_at UPDATE',
  'shifa_app support_access_grant.ended_by UPDATE',
  'shifa_app support_access_grant.ended_by_name UPDATE',
  // A-07-08: a clinic's Garage key follows a new root key
  'shifa_app tenant_storage.access_key_id UPDATE',
  'shifa_app tenant_storage.key_id UPDATE',
  'shifa_app tenant_storage.provisioned_at UPDATE',
  'shifa_app two_factor.id SELECT',
  'shifa_app two_factor.user_id SELECT',
  'shifa_app two_factor.verified SELECT',
  // A-07-08: an upload goes forward, ends, and follows its chart in a merge
  'shifa_app upload_session.patient_id UPDATE',
  'shifa_app upload_session.received UPDATE',
  'shifa_app upload_session.state UPDATE',
  // A-07-07: a doctor has read a colleague's addendum
  'shifa_app visit_addendum_notice.seen_at UPDATE',
  // A-10-02: the released voice packs: which version, in what order, and each clip's verdict
  'shifa_app voice_clip_mark.clip_key SELECT',
  'shifa_app voice_clip_mark.seq SELECT',
  'shifa_app voice_clip_mark.sha256 SELECT',
  'shifa_app voice_clip_mark.verdict SELECT',
  'shifa_app voice_pack.id SELECT',
  'shifa_app voice_pack.version SELECT',
  'shifa_app voice_pack_release.pack_id SELECT',
  'shifa_app voice_pack_release.seq SELECT',
  'shifa_auth membership.status UPDATE',
  'shifa_auth membership.updated_at UPDATE',
  'shifa_auth membership.user_id UPDATE',
  'shifa_auth role_assignment.branch_id SELECT',
  'shifa_auth role_assignment.id SELECT',
  'shifa_auth role_assignment.membership_id SELECT',
  'shifa_auth role_assignment.role SELECT',
  'shifa_auth role_assignment.tenant_id SELECT',
  // A-02-04: each session's idle limit (the idle key only, by policy)
  'shifa_auth setting_value.key SELECT',
  'shifa_auth setting_value.locked SELECT',
  'shifa_auth setting_value.scope SELECT',
  'shifa_auth setting_value.scope_id SELECT',
  'shifa_auth setting_value.tenant_id SELECT',
  'shifa_auth setting_value.value SELECT',
  'shifa_auth setup_link.used_at UPDATE',
  // A-02-05: a hand-off used once, an expired grant closed (policies)
  'shifa_auth support_access_grant.end_reason UPDATE',
  'shifa_auth support_access_grant.ended_at UPDATE',
  'shifa_auth support_access_grant.handoff_expires_at UPDATE',
  'shifa_auth support_access_grant.handoff_token_hash UPDATE',
  // A-02-06: renames, archives and restores of cities and areas (place actions, guard trigger)
  // A-02-07: an announcement edited or ended (policies keep each to its action)
  'shifa_platform announcement.body UPDATE',
  'shifa_platform announcement.ended_by UPDATE',
  'shifa_platform announcement.ended_by_name UPDATE',
  'shifa_platform announcement.ended_early UPDATE',
  'shifa_platform announcement.ends_at UPDATE',
  'shifa_platform announcement.level UPDATE',
  'shifa_platform announcement.starts_at UPDATE',
  'shifa_platform announcement.target UPDATE',
  'shifa_platform announcement.updated_at UPDATE',
  'shifa_platform announcement.version UPDATE',
  'shifa_platform area.archived_at UPDATE',
  'shifa_platform area.name UPDATE',
  'shifa_platform area.name_key UPDATE',
  'shifa_platform area.updated_at UPDATE',
  'shifa_platform city.archived_at UPDATE',
  'shifa_platform city.name UPDATE',
  'shifa_platform city.name_key UPDATE',
  'shifa_platform city.updated_at UPDATE',
  'shifa_platform membership.display_name SELECT',
  'shifa_platform membership.id SELECT',
  'shifa_platform membership.phone_e164 SELECT',
  // A-01-11: a pending owner's phone corrected (OD-99)
  'shifa_platform membership.phone_e164 UPDATE',
  'shifa_platform membership.status SELECT',
  'shifa_platform membership.tenant_id SELECT',
  'shifa_platform membership.updated_at UPDATE',
  'shifa_platform membership.user_id SELECT',
  'shifa_platform role_assignment.id SELECT',
  'shifa_platform role_assignment.membership_id SELECT',
  'shifa_platform role_assignment.role SELECT',
  'shifa_platform role_assignment.tenant_id SELECT',
  // A-02-04: the super admin's lock with a value, never a value's clinic, scope or key
  'shifa_platform setting_value.locked UPDATE',
  'shifa_platform setting_value.set_at UPDATE',
  'shifa_platform setting_value.set_by UPDATE',
  'shifa_platform setting_value.value UPDATE',
  'shifa_platform setup_link.created_at SELECT',
  'shifa_platform setup_link.expires_at SELECT',
  'shifa_platform setup_link.id SELECT',
  'shifa_platform setup_link.membership_id SELECT',
  'shifa_platform setup_link.purpose SELECT',
  'shifa_platform setup_link.replaced_at SELECT',
  'shifa_platform setup_link.replaced_at UPDATE',
  'shifa_platform setup_link.tenant_id SELECT',
  'shifa_platform setup_link.used_at SELECT',
  // A-02-05: support grants without the hand-off hash; open, hand off, end (support actions)
  'shifa_platform support_access_grant.admin_name SELECT',
  'shifa_platform support_access_grant.admin_user_id SELECT',
  'shifa_platform support_access_grant.end_reason SELECT',
  'shifa_platform support_access_grant.end_reason UPDATE',
  'shifa_platform support_access_grant.ended_at SELECT',
  'shifa_platform support_access_grant.ended_at UPDATE',
  'shifa_platform support_access_grant.ended_by SELECT',
  'shifa_platform support_access_grant.ended_by UPDATE',
  'shifa_platform support_access_grant.ended_by_name SELECT',
  'shifa_platform support_access_grant.ended_by_name UPDATE',
  'shifa_platform support_access_grant.expires_at SELECT',
  'shifa_platform support_access_grant.handoff_expires_at SELECT',
  'shifa_platform support_access_grant.handoff_expires_at UPDATE',
  'shifa_platform support_access_grant.handoff_token_hash UPDATE',
  'shifa_platform support_access_grant.id SELECT',
  'shifa_platform support_access_grant.opened_at SELECT',
  'shifa_platform support_access_grant.reason SELECT',
  'shifa_platform support_access_grant.tenant_id SELECT',
  // A-10-02: a voice pack's check, written once (guard), and an upload's next chunk
  'shifa_platform voice_pack.checked_at UPDATE',
  'shifa_platform voice_pack.checks UPDATE',
  'shifa_platform voice_pack.state UPDATE',
  'shifa_platform voice_pack_upload.content UPDATE',
];

/** Column ACL entries (not table grants) of the application roles in `public`. */
const columnGrants = sql`
  select format('%s %s.%s %s', r.rolname, c.relname, a.attname, x.privilege_type) as g
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    cross join lateral aclexplode(a.attacl) x
    join pg_roles r on r.oid = x.grantee
   where n.nspname = 'public' and a.attacl is not null and not a.attisdropped
     and r.rolname in ('shifa_app', 'shifa_auth', 'shifa_platform', 'shifa_patient')
   order by 1`;

describe('column-level grants', () => {
  it('match the reviewed list exactly', async () => {
    const db = ownerDb(await ensureWorkerDatabase('9997'));
    const { rows } = await db.execute<{ g: string }>(columnGrants);
    expect(rows.map((r) => r.g).sort()).toEqual(
      [
        ...EXPECTED_COLUMN_GRANTS,
        ...MESSAGING_COLUMN_GRANTS,
        ...PUBLIC_COLUMN_GRANTS,
        ...RELEASE_COLUMN_GRANTS,
        ...EXPORT_COLUMN_GRANTS,
        ...ONLINE_COLUMN_GRANTS,
      ].sort(),
    );
  });

  it('a stray column grant fails the comparison (red case)', async () => {
    class RolledBack extends Error {}
    let found: string[] = [];
    await expect(
      ownerDb(await ensureWorkerDatabase('9997')).transaction(async (tx) => {
        await tx.execute(sql`grant select (token_hash) on setup_link to shifa_platform`);
        const { rows } = await tx.execute<{ g: string }>(columnGrants);
        found = rows.map((r) => r.g);
        throw new RolledBack();
      }),
    ).rejects.toThrow(RolledBack);
    expect(found).toContain('shifa_platform setup_link.token_hash SELECT');
    expect(found).not.toEqual(EXPECTED_COLUMN_GRANTS);
  });

  it('the presence check sees a column UPDATE grant on an append-only table', async () => {
    class RolledBack extends Error {}
    let found: string[] = [];
    await expect(
      ownerDb(await ensureWorkerDatabase('9997')).transaction(async (tx) => {
        await tx.execute(sql`grant update (event) on audit_event to shifa_app`);
        found = await checkRlsPresence(tx as unknown as Catalog, TABLE_CLASSIFICATION);
        throw new RolledBack();
      }),
    ).rejects.toThrow(RolledBack);
    expect(found).toEqual([expect.stringMatching(/audit_event.*append-only.*shifa_app.*UPDATE/)]);
  });
});
