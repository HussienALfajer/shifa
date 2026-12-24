// Messaging's UNBOOKED_FOLLOW_UPS_PORT (spec A-09 criteria 9, 39; slice A-09-04): the report's own
// read of the follow-ups nobody booked, by branch and days or by visit. No clinical text.
import { Injectable } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { sql } from 'drizzle-orm';
import type { UnbookedFollowUpRow, UnbookedFollowUpsPort } from '../messaging/index.ts';
import { unbookedFollowUps } from './unbooked-follow-ups.ts';

interface Row extends Record<string, unknown> {
  visit_id: string;
  patient_id: string;
  member_id: string;
  branch_id: string;
  due_on: string;
}

@Injectable()
export class UnbookedFollowUps implements UnbookedFollowUpsPort {
  async unbooked(
    tx: Tx,
    of: Parameters<UnbookedFollowUpsPort['unbooked']>[1],
  ): Promise<UnbookedFollowUpRow[]> {
    const which =
      'visitIds' in of
        ? sql`u.visit_id in (select value::uuid from json_array_elements_text(${JSON.stringify(of.visitIds)}::json))`
        : sql`u.branch_id = ${of.branchId}::uuid and u.due_on between ${of.from}::date and ${of.to}::date`;
    const { rows } = await tx.execute<Row>(
      sql`select u.visit_id, u.patient_id, u.member_id, u.branch_id, u.due_on::text as due_on
          from ${unbookedFollowUps()} u where ${which} order by u.due_on, u.visit_id`,
    );
    return rows.map((r) => ({
      visitId: r.visit_id,
      patientId: r.patient_id,
      memberId: r.member_id,
      branchId: r.branch_id,
      dueOn: r.due_on,
    }));
  }
}
