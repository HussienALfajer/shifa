// A-03 criterion 8 (A-03-08): every table that refers to a chart registers a merge step, and a
// start-up check refuses a chart foreign key without one. The check reads the catalog
// (`chartForeignKeys`) and compares it with the registry of the patients module.
import { chartForeignKeys } from '@shifa/db';
import { ownerDb, testDb } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { assertMergeStepsRegistered, MERGE_STEP_KEYS } from '../../src/modules/patients/index.ts';

const db = testDb();

afterAll(async () => {
  await ownerDb().execute(sql`drop table if exists merge_probe`);
});

describe('the start-up check of chart foreign keys', () => {
  it('finds the A-03 chart foreign keys, each with a registered step', async () => {
    const keys = await chartForeignKeys(db);
    expect(keys.map((k) => k.constraint).sort()).toEqual([
      // A-04-04: appointments move to the kept chart
      'appointment_patient_fk',
      // A-07-09: attachments move; the chart one was attached to stays named
      'attachment_from_patient_fk',
      'attachment_patient_fk',
      // A-11b-04: tries to link a chart count on against the kept one
      'chart_link_attempt_patient_fk',
      // A-11a-04: links of patients' accounts move, those of another phone ended
      'chart_link_patient_fk',
      // A-07-04: the problem list moves to the kept chart
      'chart_problem_patient_fk',
      // A-08-03: issued documents move; the chart one was issued on stays named
      'clinical_document_from_patient_fk',
      'clinical_document_patient_fk',
      // B-02-09: consents move; the chart one was signed on stays named
      'dental_consent_from_patient_fk',
      'dental_consent_patient_fk',
      // B-02-02: dental plans move; the chart one was made on stays named
      'dental_plan_from_patient_fk',
      'dental_plan_patient_fk',
      // A-11b-04: what a patient said of their health goes with the history
      'health_sharing_patient_fk',
      // A-07-05: the history moves; the chart an item came from, and reviews, stay as written
      'history_item_from_patient_fk',
      'history_item_patient_fk',
      'history_review_patient_fk',
      // A-06-04b: invoices move to the kept chart
      'invoice_patient_fk',
      // A-09-03: messages move to the kept chart
      'message_patient_fk',
      // A-11a-04: a chart made online stays named; what looked like the other looks like the kept one
      'online_chart_patient_fk',
      'online_chart_similar_fk',
      // A-06-07: the other chart's credit moves to the kept chart (merged_out / merged_in rows)
      'patient_credit_entry_patient_fk',
      // A-05-09: duplicate flags of charts registered offline stay as history
      'patient_duplicate_flag_candidate_fk',
      'patient_duplicate_flag_patient_fk',
      'patient_field_value_patient_fk',
      'patient_name_token_patient_fk',
      // B-01-06: the mouth the patient was sent goes to a kept chart that has none, else is withdrawn
      'patient_release_patient_fk',
      'patient_treating_doctor_patient_fk',
      // A-06-06: receipts stay on the chart that took them (append-only)
      'receipt_patient_fk',
      // A-08-05: report drafts move to the kept chart
      'report_draft_patient_fk',
      // A-07-08: uploads on their way, and those of the last day, go to the kept chart
      'upload_session_patient_fk',
      // A-07-05: the chart a visit was written on stays named
      'visit_from_patient_fk',
      // A-07-02: visits, drafts and signed, move to the kept chart
      'visit_patient_fk',
    ]);
    expect(() => {
      assertMergeStepsRegistered(keys);
    }).not.toThrow();
    expect([...MERGE_STEP_KEYS].sort()).toEqual(keys.map((k) => k.constraint).sort());
  });

  it('refuses a table whose chart foreign key has no step, naming the constraint', async () => {
    await ownerDb().execute(sql`create table if not exists merge_probe (
      id uuid primary key, tenant_id uuid not null, patient_id uuid not null,
      constraint merge_probe_patient_fk foreign key (tenant_id, patient_id)
        references patient (tenant_id, id))`);
    const keys = await chartForeignKeys(db);
    expect(keys.map((k) => k.constraint)).toContain('merge_probe_patient_fk');
    expect(() => {
      assertMergeStepsRegistered(keys);
    }).toThrow(/merge_probe_patient_fk/);
  });
});
