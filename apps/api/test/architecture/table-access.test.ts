// A-01b criterion 8: modules read and write only their own tables. Each module may import from
// @shifa/db only the tables it owns, plus the reads listed below with their reason; anything
// else (a new module reaching into team or identity tables) fails here. A table reached through
// EXCEPTIONS may only be read: `.insert(t)`, `.update(t)` or `.delete(t)` on it fails unless
// WRITES lists it with its reason (A-01-05). Companion of module-imports.test.ts, which checks
// how modules import each other.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as shifaDb from '@shifa/db';
import { is, Table } from 'drizzle-orm';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { BILLING_EXCEPTIONS, BILLING_OWNED } from './table-access.billing.ts';
import {
  CLINICAL_EXCEPTIONS,
  CLINICAL_OWNED,
  MERGED_CLINICAL,
  PRINT_EXCEPTIONS,
} from './table-access.clinical.ts';
import { QUEUE_EXCEPTIONS } from './table-access.queue.ts';

const SRC = join(import.meta.dirname, '..', '..', 'src');

/** Tables each module owns (writes and reads). */
const OWNED: Readonly<Record<string, readonly string[]>> = {
  health: [],
  identity: [
    'user',
    'session',
    'account',
    'verification',
    'twoFactor',
    'platformAdmin',
    'authThrottle',
    // A-05-06: waiting-room TVs' pairing codes, before any clinic is known (the auth path)
    'screenPairing',
    // A-09-02: phones proven by WhatsApp or at reception, the platform's number and its messages'
    // receipts (all on the auth path)
    'phoneProof',
    'phoneClaim',
    'platformInbound',
    'platformWhatsapp',
    'auditEvent',
  ],
  platform: ['tenant', 'auditEvent'],
  entitlements: [
    'plan',
    'planFeature',
    'addon',
    'tenantAddon',
    'tenantOverride',
    'tenantOverrideEvent',
  ],
  branches: ['branch', 'auditEvent'],
  team: ['membership', 'roleAssignment', 'permissionOverride', 'setupLink', 'auditEvent'],
  // A-02-03
  flags: ['featureFlag', 'featureFlagTenant'],
  capabilities: [],
  // A-02-04: the settings cascade, and the owner's change of the idle sign-out (audited)
  settings: ['settingValue', 'platformSettingValue', 'auditEvent'],
  // A-02-05: support grants (open, hand off, end, the owner's end, every request audited)
  support: ['supportAccessGrant', 'auditEvent'],
  // A-02-06: cities and areas (the super admin's, audited by withPlatformAdmin())
  places: ['city', 'area'],
  // A-02-07: announcements (the super admin's, audited by withPlatformAdmin(); a member's banner
  // and dismissals) and the daily usage counters
  announcements: ['announcement', 'announcementTarget', 'announcementDismissal'],
  usage: ['usageDaily'],
  // A-03-02: a clinic's charts and its file-number counter (audited per chart event)
  patients: [
    'patient',
    'patientFileCounter',
    'patientNameToken',
    'patientTreatingDoctor',
    // A-03-05: custom field definitions and their choices
    'patientField',
    'patientFieldOption',
    // A-03-06: a chart's custom field values
    'patientFieldValue',
    // A-05-09: probable duplicates of a chart registered offline, flagged for the owner
    'patientDuplicateFlag',
    'auditEvent',
  ],
  // A-04-02: rooms and appointment types with their doctor and room links (audited per change)
  scheduling: [
    'room',
    'appointmentType',
    'appointmentTypeDoctor',
    'appointmentTypeRoom',
    // A-04-03: a doctor's schedule per branch, its weeks and their shifts
    'schedule',
    'scheduleWeek',
    'scheduleShift',
    // A-04-03 part 2: leave, extra shifts and closures
    'scheduleException',
    'auditEvent',
  ],
  // A-04-04: appointments, their history and the queue counters (audited per booking)
  appointments: ['appointment', 'appointmentEvent', 'appointmentQueueCounter', 'auditEvent'],
  // A-05-02: the day's occurrences, queue entries, kept commands and reception devices (audited
  // per move); an appointment's status and history go through the appointments module
  // A-05-03: each doctor × branch's walk-in rule and default room
  queue: [
    'queueOccurrence',
    'queueEntry',
    'queueCommand',
    'memberDevice',
    'queueSetting',
    // A-05-04: calls and recalls, the occurrence's delays, a doctor's room for a day
    'queueCall',
    'queueDelay',
    'queueDoctorRoom',
    // A-05-06: a branch's waiting-room screens
    'queueScreen',
    // A-05-07: tickets' QR token hashes
    'queueTicketToken',
    // A-05-08: the change feed (rows written by triggers; read and pruned by the offline pull)
    'offlineCounter',
    'offlineChange',
    // A-05-09: the uploaded offline commands' stored results
    'offlineCommand',
    'auditEvent',
  ],
  // A-05-05: signals waiting for the relay (written in the change's transaction by `signal()`)
  realtime: ['realtimeOutbox'],
  // A-06: billing (table-access.billing.ts)
  billing: BILLING_OWNED,
  // A-07: visits and the clinical record (table-access.clinical.ts)
  clinical: CLINICAL_OWNED,
  // A-07-08: the clinic's bucket, uploads on their way, stored files
  files: ['tenantStorage', 'uploadSession', 'storedFile'],
  // A-08-02: the letterhead, the layouts by version, each doctor's print profile
  print: ['clinicBranding', 'branchBranding', 'printLayout', 'doctorPrintProfile', 'auditEvent'],
  // A-07-04: the platform's clinical lists (the super admin's, audited by withPlatformAdmin())
  'clinical-lists': ['clinicalListReview', 'clinicalListChange'],
  // A-09-02: a clinic's WhatsApp session, who accepted the risk, the opt-ins, the owner's trials,
  // the receipts of handled events and the day's integers; the super admin's stops and the
  // platform's number (audited by withPlatformAdmin())
  messaging: [
    'whatsappSession',
    'whatsappRiskAcceptance',
    'whatsappOptIn',
    'whatsappTest',
    'whatsappSeen',
    'messagingDaily',
    'messagingStop',
    'platformWhatsapp',
    'auditEvent',
  ],
};

/** Tables a module reaches outside what it owns, each with its reason. */
const EXCEPTIONS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  identity: {
    tenant:
      'the principal reads the active clinic’s idle limit and status; the chooser lists clinics',
    membership: 'the principal and sign-in read the person’s own memberships; a link binds one',
    roleAssignment: 'the principal’s roles in the active clinic (read per request)',
    permissionOverride: 'the principal’s toggles in the active clinic (read per request)',
    branch:
      'read: the active branch is checked against the clinic; the chooser and an invitation name branches',
    setupLink: 'opening and using a link on the auth path, by its token hash alone',
    supportAccessGrant:
      'a support session reads its grant per request; a hand-off finds it by its token hash (A-02-05)',
  },
  messaging: {
    tenant:
      'read: a message names the clinic; a suspended clinic sends none; the super admin’s list names clinics that need attention (A-09 criteria 31, 48, 58)',
    patient: 'read: how many active charts the opt-ins are counted against (A-09 criterion 14)',
    membership:
      'read: who linked the number is named; the owners’ own channels are told of a change (A-09 criterion 14)',
    roleAssignment: 'read: only the clinic’s owners are told (A-09 criterion 14)',
    phoneProof: 'read: today’s proven and unfinished codes, as integers (A-09 criterion 31)',
    platformInbound: 'read: today’s hidden senders, as an integer (A-09 criterion 27)',
  },
  support: {
    tenant: 'read: a grant is opened on an existing clinic, suspended too (A-02 criterion 14)',
    membership: 'read: the ending owner’s name, shown on the support tab’s ended page',
  },
  platform: {
    membership: 'the owner card of a clinic (owner memberships only, by policy)',
  },
  entitlements: {
    tenant: 'a clinic’s type is its plan (A-02 criterion 1); read only',
  },
  flags: {
    tenant: 'read: the flags list names the selected clinics; a selection must name a clinic',
  },
  capabilities: {
    tenant: 'read: the subscription card shows the clinic’s plan, status and end date (A-02 6)',
  },
  branches: {
    membership: 'read: the members whose sessions end when a branch is archived (A-01b 4, 9)',
    roleAssignment: 'read: who holds a role in a branch (cards, archive preview)',
  },
  team: {
    branch: 'read: a role assignment names an active branch of the clinic',
  },
  settings: {
    tenant: 'read: a clinic’s type is its plan, whose setting values apply (A-02 criterion 8)',
  },
  announcements: {
    tenant: 'read: the list names the selected clinics; a selection must name existing clinics',
  },
  usage: {
    tenant: 'read: the usage view answers 404 for a clinic that does not exist',
    membership:
      'a sign-in stamps the member’s last_sign_in_on, so each member counts once a day (A-02 criterion 17)',
  },
  patients: {
    branch:
      'read: a chart keeps the branch it was registered in, named on its summary (A-03 criteria 1, 32)',
    membership:
      'read: the summary names who registered, last saved and archived the chart (A-03 criterion 32); treating doctors are doctor members, active or not (A-03 criterion 10)',
    roleAssignment:
      'read: only members holding the doctor role are treating doctors, and a doctor who registers a chart is added (A-03 criterion 10); the impact of "my patients only" counts doctors who are owners (A-03 criterion 41)',
    supportAccessGrant:
      'read: the chart read log names the super admin of a support session’s opening (A-03 criterion 19)',
    appointment:
      'a merge moves the other chart’s appointments to the kept chart (A-03 criterion 8, A-04-04); a search result counts the chart’s no-shows (A-05 criterion 13)',
    appointmentEvent:
      'a merge writes a `moved_chart` line in each moved appointment’s history (A-04-05)',
    invoice: 'a merge moves the other chart’s invoices to the kept chart (A-03 criterion 8)',
    patientCreditEntry:
      'a merge moves the other chart’s credit to the kept chart by a `merged_out` and `merged_in` pair (A-06-07)',
    ...MERGED_CLINICAL,
    uploadSession: 'a merge moves the other chart’s uploads to the kept chart (A-07-08)',
  },
  appointments: {
    membership:
      'read: an appointment names its doctor; the member behind the user decides a doctor’s own calendar (A-04 criteria 10, 18)',
    queueEntry:
      'read: an appointment’s card and detail show its ticket number, arrival and place in the queue (A-05 criteria 7, 39)',
    queueOccurrence:
      'read: a slot appointment’s ticket names its shift occurrence on the card (A-05 criterion 7)',
    memberDevice:
      'read: the appointment’s history names the device of each queue move (A-05 criteria 27, 39)',
    queueDelay:
      'read: a waiting patient’s expected time on the card, list and detail adds the doctor’s delay (A-05 criteria 11, 12)',
  },
  queue: QUEUE_EXCEPTIONS,
  billing: BILLING_EXCEPTIONS,
  print: PRINT_EXCEPTIONS,
  clinical: CLINICAL_EXCEPTIONS,
  places: {
    branch:
      'read: the archived places a branch of the clinic still holds stay offered to it (A-02 criterion 15)',
  },
  realtime: {
    branch:
      'read: the staff token is issued only for the session’s branch while it is not archived (A-05-05)',
  },
  scheduling: {
    branch:
      'read: a room belongs to an active branch of the clinic; a booking role reads the rooms of its branches (A-04 criterion 2)',
    membership:
      'read: a type’s doctors are doctor members, named on its card; a stale answer names who saved (A-04 criteria 3, 17)',
    roleAssignment: 'read: only members holding the doctor role offer a type (A-04 criterion 3)',
  },
};

/** Exception tables a module also writes, each with its reason. */
const WRITES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  patients: {
    appointment:
      'the merge step of `appointment_patient_fk` sets the kept chart on the other chart’s appointments (A-03 criterion 8)',
    appointmentEvent: 'the merge step writes a `moved_chart` line per moved appointment (A-04-05)',
    invoice: 'the merge step of `invoice_patient_fk` moves them to the kept chart (A-03-08)',
    patientCreditEntry:
      'the merge step of `patient_credit_entry_patient_fk` writes the `merged_out` and `merged_in` rows (A-06-07)',
    visit: 'the merge step of `visit_patient_fk` moves them to the kept chart (A-07-02)',
    chartProblem: 'the merge step of `chart_problem_patient_fk` moves them (A-07-04)',
    historyItem: 'the merge step of `history_item_patient_fk` moves and combines them (A-07-05)',
    uploadSession: 'the merge step of `upload_session_patient_fk` moves them (A-07-08)',
    attachment: 'the merge step of `attachment_patient_fk` moves them (A-07-09)',
    clinicalDocument: 'the merge step of `clinical_document_patient_fk` moves them (A-08-03)',
    reportDraft: 'the merge step of `report_draft_patient_fk` moves them (A-08-05)',
    historyItemRevision: 'the same step keeps what an item was before «تنبيه» joined it (A-07-05)',
  },
  usage: {
    membership: 'a sign-in stamps last_sign_in_on (members signed in per day, A-02 criterion 17)',
  },
  identity: {
    membership: 'accepting a link or an invitation binds it; a request stamps last_active_at',
    setupLink: 'using a link marks it used, on the auth path',
    supportAccessGrant:
      'a hand-off is used once (its hash cleared); an expired grant is closed as `expiry`, once',
  },
};

const WRITE_METHODS = new Set(['insert', 'update', 'delete']);

/** Export name → is it a table, from the real package. */
const TABLES = new Set(
  Object.entries(shifaDb)
    .filter(([, value]) => is(value, Table))
    .map(([name]) => name),
);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith('.ts') ? [path] : [];
  });
}

const fromDb = (node: ts.Statement): node is ts.ImportDeclaration | ts.ExportDeclaration =>
  (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
  node.moduleSpecifier !== undefined &&
  ts.isStringLiteral(node.moduleSpecifier) &&
  node.moduleSpecifier.text === '@shifa/db';

/** Every name imported from '@shifa/db' (or `import * as`, reported as '*'). */
function dbImports(source: ts.SourceFile): string[] {
  const names: string[] = [];
  for (const node of source.statements) {
    if (!fromDb(node)) continue;
    if (ts.isImportDeclaration(node)) {
      const bindings = node.importClause?.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) names.push('*');
      if (bindings && ts.isNamedImports(bindings)) {
        for (const el of bindings.elements) names.push((el.propertyName ?? el.name).text);
      }
    } else if (node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const el of node.exportClause.elements) names.push((el.propertyName ?? el.name).text);
    } else {
      names.push('*');
    }
  }
  return names;
}

/** Tables (export names) passed to `.insert()`, `.update()` or `.delete()` in `source`. */
function dbWrites(source: ts.SourceFile): string[] {
  const local = new Map<string, string>();
  for (const node of source.statements) {
    if (!fromDb(node) || !ts.isImportDeclaration(node)) continue;
    const bindings = node.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const el of bindings.elements) local.set(el.name.text, (el.propertyName ?? el.name).text);
  }
  const writes: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      WRITE_METHODS.has(node.expression.name.text)
    ) {
      const [target] = node.arguments;
      const table = target && ts.isIdentifier(target) ? local.get(target.text) : undefined;
      if (table !== undefined) writes.push(table);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return writes;
}

interface Scan {
  /** `file → table` imports and `file writes table` writes that break the lists. */
  problems: string[];
  /** `module → table` for every write to a table the module does not own. */
  exceptionWrites: string[];
}

function scan(modulesRoot: string): Scan {
  const problems: string[] = [];
  const found = new Set<string>();
  for (const module of readdirSync(modulesRoot)) {
    const owned = new Set(OWNED[module] ?? []);
    const allowed = new Set([...owned, ...Object.keys(EXCEPTIONS[module] ?? {})]);
    const writable = new Set([...owned, ...Object.keys(WRITES[module] ?? {})]);
    if (!(module in OWNED)) problems.push(`${module}: module without a table list`);
    for (const file of sourceFiles(join(modulesRoot, module))) {
      const name = relative(modulesRoot, file).replaceAll('\\', '/');
      const text = readFileSync(file, 'utf8');
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
      for (const imported of dbImports(source)) {
        if (imported === '*') problems.push(`${name} → * (namespace import of @shifa/db)`);
        else if (TABLES.has(imported) && !allowed.has(imported)) {
          problems.push(`${name} → ${imported}`);
        }
      }
      for (const table of new Set(dbWrites(source))) {
        if (!owned.has(table)) found.add(`${module} → ${table}`);
        if (allowed.has(table) && !writable.has(table)) problems.push(`${name} writes ${table}`);
      }
    }
  }
  return { problems: problems.sort(), exceptionWrites: [...found].sort() };
}

/** Every import and write of a module that its lists do not allow. */
export function tableViolations(modulesRoot: string): string[] {
  return scan(modulesRoot).problems;
}

describe('module table access', () => {
  it('knows the tables of @shifa/db', () => {
    expect(TABLES).toContain('membership');
    expect(TABLES).toContain('user');
    expect(TABLES).not.toContain('createClinic');
  });

  it('every module imports only its own tables and the listed reads', () => {
    expect(tableViolations(join(SRC, 'modules'))).toEqual([]);
  });

  it('every listed table exists', () => {
    const lists = [
      ...Object.values(OWNED),
      ...Object.values(EXCEPTIONS).map(Object.keys),
      ...Object.values(WRITES).map(Object.keys),
    ];
    for (const list of lists) {
      for (const table of list) expect(TABLES, table).toContain(table);
    }
  });

  it('the branches module owns `branch`; team and identity only read it', () => {
    expect(OWNED['branches']).toEqual(['branch', 'auditEvent']);
    expect(Object.keys(EXCEPTIONS['team'] ?? {})).toContain('branch');
    expect(Object.keys(WRITES['team'] ?? {})).not.toContain('branch');
    expect(Object.keys(WRITES['identity'] ?? {})).not.toContain('branch');
  });

  it('every WRITES entry is an exception of its module and is used', () => {
    const listed = Object.entries(WRITES).flatMap(([module, tables]) =>
      Object.keys(tables).map((table) => {
        expect(Object.keys(EXCEPTIONS[module] ?? {}), `${module} → ${table}`).toContain(table);
        return `${module} → ${table}`;
      }),
    );
    expect(scan(join(SRC, 'modules')).exceptionWrites).toEqual(listed.sort());
  });

  it('red: a module reaching into another module’s tables fails', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const root = mkdtempSync(join(tmpdir(), 'shifa-table-access-'));
    try {
      mkdirSync(join(root, 'team'));
      mkdirSync(join(root, 'reports'));
      writeFileSync(
        join(root, 'team', 'x.ts'),
        "import { membership, session as s } from '@shifa/db';\nexport { membership, s };\n",
      );
      writeFileSync(
        join(root, 'reports', 'r.ts'),
        "import * as db from '@shifa/db';\nexport { db };\n",
      );
      expect(tableViolations(root)).toEqual([
        'reports/r.ts → * (namespace import of @shifa/db)',
        'reports: module without a table list',
        'team/x.ts → session',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('red: a write to a table reached only for reads fails', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const root = mkdtempSync(join(tmpdir(), 'shifa-table-writes-'));
    try {
      mkdirSync(join(root, 'team'));
      mkdirSync(join(root, 'platform'));
      writeFileSync(
        join(root, 'team', 'w.ts'),
        [
          "import { branch as b, membership } from '@shifa/db';",
          'export const w = (tx: any) => [',
          "  tx.update(b).set({ name: 'x' }),",
          '  tx.insert(membership).values({}),',
          '  tx.select().from(b),',
          '];',
          '',
        ].join('\n'),
      );
      writeFileSync(
        join(root, 'platform', 'p.ts'),
        "import { membership } from '@shifa/db';\nexport const p = (tx: any) => tx.delete(membership);\n",
      );
      // team owns membership; branch and platform's membership are read-only exceptions.
      expect(tableViolations(root)).toEqual([
        'platform/p.ts writes membership',
        'team/w.ts writes branch',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
