// Privileges on the tables of doctors' verification, the public page and the online rules (A-11a-02,
// ADR-0063), for privileges.test.ts and privileges-columns.test.ts.
import type { Priv } from './privileges.expected.ts';

/** What shifa_app holds on the verification and public-page tables (A-11a-02). */
export const PUBLIC_APP: Readonly<Record<string, readonly Priv[]>> = {
  // A person's own rows; what a decision writes is no column of these grants (below)
  doctor_verification: ['SELECT', 'INSERT'],
  doctor_profile: ['SELECT', 'INSERT'],
  verification_paper: ['SELECT', 'INSERT'],
  doctor_photo: ['SELECT', 'INSERT', 'DELETE'],
  // SELECT by column: why the platform changed an address stays the platform's (below)
  public_address: ['INSERT'],
  published_clinic: ['SELECT', 'INSERT'],
  public_page: ['SELECT', 'INSERT', 'UPDATE'],
  doctor_listing: ['SELECT', 'INSERT', 'UPDATE'],
  online_rule: ['SELECT', 'INSERT', 'UPDATE'],
  public_visit_daily: ['SELECT', 'INSERT', 'UPDATE'],
  branch_place_check: ['SELECT', 'INSERT'],
};

/** Column UPDATE grants of the same tables: `[role, table, columns]`. */
const PUBLIC_UPDATES: readonly [role: string, table: string, columns: string][] = [
  [
    'shifa_app',
    'doctor_verification',
    'sent_name name_key sent_specialty sent_licence licence_key sent_licence_ends_on sent_at sent_clinic_id sent_city_id version last_command_id updated_at',
  ],
  ['shifa_app', 'doctor_profile', 'request bio photo_id version last_command_id updated_at'],
  ['shifa_app', 'verification_paper', 'state mime received pages uploaded_at sent_at delete_after'],
  ['shifa_app', 'published_clinic', 'content built_at'],
  [
    'shifa_app',
    'branch_place_check',
    'state note branch_name city_id place changed_at changed_by_name version',
  ],
  [
    'shifa_platform',
    'doctor_verification',
    'approved_licence approved_licence_ends_on approved_licence_key decision decided_at decided_by decided_by_name stop_reason opened_by opened_by_name opened_at version last_command_id updated_at licence_told_for',
  ],
  [
    'shifa_platform',
    'doctor_profile',
    'standing request approved_name approved_specialty verified_at updated_at',
  ],
  ['shifa_platform', 'verification_paper', 'state note wrapped_key delete_after deleted_at'],
  [
    'shifa_platform',
    'public_address',
    'redirects_until changed_at change_reason command_id version',
  ],
  [
    'shifa_platform',
    'branch_place_check',
    'state note checked_place decided_at decided_by decided_by_name version last_command_id',
  ],
];

/** As `privileges-columns.test.ts` lists them: `role table.column PRIVILEGE`. */
export const PUBLIC_COLUMN_GRANTS: readonly string[] = [
  ...PUBLIC_UPDATES.flatMap(([role, table, columns]) =>
    columns.split(' ').map((c) => `${role} ${table}.${c} UPDATE`),
  ),
  ...'address clinic_id redirects_until changed_at command_id version created_at'
    .split(' ')
    .map((c) => `shifa_app public_address.${c} SELECT`),
];
