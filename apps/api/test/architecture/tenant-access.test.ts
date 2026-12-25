// A-01b criterion 8 (review 3 of A-01-04): product modules reach tenant data only through
// TenantDb with the scope the guard checked. The raw handle (SHIFA_DB), a direct withTenant(),
// and the scope exceptions (linkScope(), withScope(); A-05-06 deviceScope()) are allowed only in
// the files listed
// here, each with its reason; anything new must be added with a reason, in review.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const MODULES = join(import.meta.dirname, '..', '..', 'src', 'modules');

/** Pattern → files (relative to src/modules) allowed to use it, and why. */
const ALLOWED: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  SHIFA_DB: {
    'health/health.service.ts': 'readiness probe: ping() only',
    'identity/sessions.service.ts': 'builds the principal before any scope exists (AuthPort)',
    'identity/setup-links.service.ts': 'a link page reads its roles in the link’s clinic',
    'identity/invitations.service.ts': 'answering an invitation writes the clinic’s audit row',
    'identity/my-invitations.service.ts':
      'an invitation answered from the chooser writes the clinic’s audit row (OD-90)',
    'identity/switcher.service.ts':
      'a switch, checked against the person’s own clinics, writes the clinic’s audit row',
    'identity/support-sessions.ts':
      'a support session’s banner names its clinic, read before any scope exists (AuthPort)',
    'support/request-audit.ts':
      'the guard records each support-session request in the clinic before any scope is bound',
    'realtime/realtime.module.ts':
      'the relay (A-05-05) works across clinics only through the realtime_outbox_* SECURITY DEFINER functions (ids and integers, never tenant rows)',
    'queue/public-queue.service.ts':
      'the public QR read (A-05-07) finds a ticket across clinics only through the queue_ticket_lookup SECURITY DEFINER function (lookupTicket), before any clinic is known',
    'queue/offline.service.ts':
      'the same play list in the device’s snapshot (A-10-03), after the snapshot’s permission was checked',
    'messaging/health.service.ts':
      'the health check (A-09-02) learns which clinics are due only through the whatsapp_sessions_due SECURITY DEFINER function (ids, never tenant rows)',
    'exports/made-files-sweep.ts':
      'the sweep of what is made in the background (A-12-04) learns which clinics are due only through the made_files_due SECURITY DEFINER function (ids, never tenant rows)',
    'messaging/engine/engine.service.ts':
      'the message worker (A-09-03, A-09-04) learns which clinics have something due only through the messages_due and message_tasks_due SECURITY DEFINER functions (ids, never tenant rows)',
    'queue/reads.service.ts':
      'the play list of the voice pack (A-10-02), platform data without a clinic, after the board’s permission was checked',
    'queue/screen-device.service.ts':
      'the same play list for a screen, after its token was checked (A-10-02)',
    'voice/clip-sound.service.ts':
      'a published clip’s sound for the public route: platform data without a clinic (A-10-02)',
    'public-page/copies.service.ts':
      'the public site finds a clinic by its published address only through lookupPublicClinic (public columns alone), before any clinic is known (A-11a-02)',
    'online-booking/request-sweep.ts':
      'the sweep of requests nobody answered (A-11a-04) learns which clinics are due only through the online_requests_due SECURITY DEFINER function (ids, never tenant rows)',
    'public-page/doctor-index.ts':
      'the index of listed doctors (A-11b-04) learns which published clinics are old in it: ids from the published copies alone',
    'patient-app/doctor-search.service.ts':
      'the search over all clinics (A-11b criterion 13) reads published_doctor alone, what each clinic’s page shows a stranger',
    'patient-app/favourites.service.ts':
      'a kept doctor’s clinic is found by its published address only through lookupPublicClinic, and shown from published_doctor (A-11b criterion 60)',
    'patient-app/news-sender.ts':
      'the sender of the app’s news (A-11b-04) learns which clinics have some only through the app_clinics_due SECURITY DEFINER function (ids, never tenant rows)',
  },
  publicScope: {
    'online-booking/holds.service.ts':
      'a time held by a stranger, in the published clinic its address names: a hold’s row and nothing of a patient (A-11a criterion 17)',
    'verification/doctor-bell.ts':
      'the bell of a doctor in the clinics they are active in, after the platform’s audited decision (A-11a criterion 6)',
    'verification/review.service.ts':
      'one number in each clinic the doctor is active in, READ ONLY: the online bookings a stop leaves standing (A-11a criterion 5)',
    'public-page/copies.service.ts':
      'the public site has no session: its clinic comes from a published address; or a change just made in that clinic writes its copy (A-11a-02)',
    'public-page/public-site.service.ts':
      'the count of a visit, the one write a stranger causes; every read runs in the read-only scope copies.service.ts found (A-11a-02)',
    'public-page/my-profile.service.ts':
      'a doctor’s agreement in another of their clinics, found among their own active doctor memberships first (A-11a criterion 47)',
    'public-page/doctor-index.ts':
      'writes the rows of the clinic whose published copy it read, and reads its branches’ places (A-11b-04)',
    'patient-app/favourites.service.ts':
      'READ ONLY: which listed doctor a published address means (A-11b criterion 60)',
  },
  withTenant: {
    'identity/support-sessions.ts':
      'the clinic’s name for the support banner, READ ONLY, in the grant’s clinic',
    'support/request-audit.ts':
      'one support.request row in the grant’s clinic per support-session request (A-02 14)',
    'identity/sessions.service.ts': 'the member’s last activity, for the principal (AuthPort)',
    'identity/tenant-view.ts': 'builds the principal before any scope exists (AuthPort)',
    'identity/clinic-choices.ts':
      'active branches of the person’s own clinics, found on the auth path first (A-01b 10)',
    'identity/switcher.service.ts':
      'clinic.switched and the archived-branch check, in a clinic found as the person’s own',
  },
  linkScope: {
    'identity/setup-links.service.ts': 'a link page, nobody signed in there',
    'identity/invitations.service.ts': 'the invited person is not yet a member there',
    'identity/my-invitations.service.ts':
      'the invited person is not yet a member there; the invitation found on the auth path by id and phone',
  },
  deviceScope: {
    'queue/screen-device.service.ts':
      'a waiting-room TV has no session: its clinic comes from a device token whose signature was checked first (A-05-06)',
  },
  ticketScope: {
    'queue/public-queue.service.ts':
      'the public QR read has no session: its clinic comes from a ticket token found by its hash (A-05-07)',
  },
  gatewayScope: {
    'messaging/clinic-events.ts':
      'a webhook has no session: its clinic comes from the session name of a container whose signature was checked first (ADR-0036)',
    'messaging/trials.service.ts': 'the trial’s message goes out after its request or event ended',
    'messaging/health.service.ts': 'the health check of the clinics whatsapp_sessions_due names',
    'messaging/engine/engine.service.ts':
      'the message worker (A-09-03) has no session: it works in the clinics messages_due and message_tasks_due name, one transaction each',
    'messaging/removal.ts':
      'forgets the session of a clinic a checked webhook, the health check or its own owner’s unlink names',
    'messaging/clinic-messaging.service.ts':
      'after a super admin’s audited stop, the clinic’s owners are told to read their page again',
  },
  jobScope: {
    'exports/made-files-sweep.ts':
      'the clinics made_files_due names, for their own files (A-12-04)',
    'exports/export-job.ts':
      'an export outlives the request that asked for it: the clinic and owner the guard checked then, and the owner’s role again while it is made (A-12-04)',
  },
  patientScope: {
    'online-booking/bookings.service.ts':
      'a signed-in patient’s booking, in the clinic of the time their own device holds (A-11a criterion 20)',
    'online-booking/my-appointments.service.ts':
      'reading an appointment that the database, under the patient’s own login, says is the account’s',
    'online-booking/my-changes.service.ts': 'cancelling and moving it, after the same check',
    'online-booking/request-sweep.ts': 'the clinics online_requests_due names, as the system',
    'online-booking/my-turns.service.ts':
      'the turn of an appointment the database, under the patient’s own login, says is the account’s (A-11b 16)',
    'patient-app/link-books.ts':
      'the account’s links in the clinics that its own login names; what a file holds is read only through an open one (A-11b 7 to 11)',
    'patient-app/news-sender.ts': 'the clinics app_clinics_due names, as the system (A-11b 28)',
    'patient-app/account-endings.ts':
      'counting what is ahead in the clinics its own login names, before a deletion (A-11b 51)',
    'patient-app/account-eraser.ts':
      'the clinics of an account whose fourteen days are over, as the system (A-11b criterion 6)',
  },
  withScope: {
    'identity/setup-links.service.ts': 'with linkScope()',
    'identity/invitations.service.ts': 'with linkScope()',
    'identity/my-invitations.service.ts': 'with linkScope()',
  },
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith('.ts') ? [path] : [];
  });
}

/**
 * Every identifier and string literal in `text`, from the TypeScript AST (security review L3):
 * an aliased import (`linkScope as ls`) still names `linkScope`, and `db['withTenant']` holds the
 * string `withTenant`.
 */
function names(file: string, text: string): Set<string> {
  const found = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) found.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
  return found;
}

export function tenantAccessViolations(root: string): string[] {
  const problems: string[] = [];
  for (const file of sourceFiles(root)) {
    const name = relative(root, file).replaceAll('\\', '/');
    const used = names(file, readFileSync(file, 'utf8'));
    for (const [pattern, files] of Object.entries(ALLOWED)) {
      if (used.has(pattern) && !(name in files)) problems.push(`${name} uses ${pattern}`);
    }
  }
  return problems.sort();
}

describe('tenant access in product modules', () => {
  it('only the listed files hold the raw handle or the link-scope exception', () => {
    expect(tenantAccessViolations(MODULES)).toEqual([]);
  });

  it('red: a module opening a tenant from request data fails', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const root = mkdtempSync(join(tmpdir(), 'shifa-tenant-access-'));
    try {
      mkdirSync(join(root, 'reports'));
      writeFileSync(
        join(root, 'reports', 'r.ts'),
        [
          "import { deviceScope as ds, linkScope as ls, withScope as ws } from '../../access/index.ts';",
          'class R {',
          '  constructor(@Inject(SHIFA_DB) private db: X) {}',
          "  run(body: B) { return this.db['withTenant']({ tenantId: body.clinicId }, fn); }",
          '  other(p: P) { return ws(this.db, ls({ tenantId: p.id, userId }), fn); }',
          '  third(q: Q) { return this.tenants.run(ds({ tenantId: q.id, branchId: null }), fn); }',
          '}',
        ].join('\n'),
      );
      expect(tenantAccessViolations(root)).toEqual([
        'reports/r.ts uses SHIFA_DB',
        'reports/r.ts uses deviceScope',
        'reports/r.ts uses linkScope',
        'reports/r.ts uses withScope',
        'reports/r.ts uses withTenant',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
