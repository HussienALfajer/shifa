// The permission catalogue (PLT-46, A-01b criteria 6, 7; OD-78): every key the API knows, with
// a sensitive flag. Only sensitive keys can be switched per member. The catalogue is injected at
// start-up (PERMISSION_CATALOGUE); routes and role grants naming any other key stop the start.
// Each later spec adds its keys here. Tests extend it with their own keys (test/access/probe.ts).

export interface PermissionDefinition {
  readonly key: string;
  /** Switchable per member (on or off against the role default). */
  readonly sensitive: boolean;
}

export const PRODUCTION_PERMISSIONS = [
  { key: 'members.view', sensitive: false },
  { key: 'members.manage', sensitive: false },
  { key: 'branches.manage', sensitive: false },
  { key: 'clinic.settings.manage', sensitive: false },
  { key: 'clinical.notes.view', sensitive: true },
  // A-02-03: what the active clinic may use (GET /clinic/capabilities), every member
  { key: 'clinic.capabilities.view', sensitive: false },
  // A-02-05 (PLT-46): reserved for support write elevation; granted to nobody in Release 1, and
  // not sensitive, so no member toggle can switch it on.
  { key: 'support.elevate', sensitive: false },
  // A-03-02 (spec A-03 Permissions): charts. View: every clinic role (a support session reads);
  // manage: register, edit, family, treating doctors; archive, merge, field definitions and the
  // read log: the owner. The routes of the last four come with later A-03 slices.
  { key: 'patients.view', sensitive: false },
  { key: 'patients.manage', sensitive: false },
  { key: 'patients.archive', sensitive: false },
  { key: 'patients.merge', sensitive: false },
  { key: 'patients.fields.manage', sensitive: false },
  { key: 'patients.read_log.view', sensitive: false },
  // A-04-02 (spec A-04 Permissions, PLT-46): rooms and appointment types are the owner's (a
  // support session reads); booking (A-04-04) is every role but the accountant, and reads the
  // active types and the rooms of its branches with it now.
  { key: 'scheduling.setup.manage', sensitive: false },
  { key: 'appointments.manage', sensitive: false },
  // A-04-03 (spec A-04 criterion 7, Permissions; PLT-46): every doctor's hours and exceptions and
  // the branch closures (owner, receptionist; a support session reads); one's own hours and
  // exceptions (owner, doctor). The routes carry `appointments.manage`, which every holder of
  // either key holds; the handlers check these two.
  { key: 'schedules.manage', sensitive: false },
  { key: 'schedules.manage_own', sensitive: false },
  // A-04-04 (spec A-04 criterion 14, Permissions; PLT-46): «حجز إضافي», booking over a conflict or
  // past capacity. Sensitive: the owner and the doctor by default, switchable per member (OD-78).
  { key: 'appointments.overbook', sensitive: true },
  // A-04-05 (spec A-04 Permissions, criteria 18, 19; PLT-46): reading appointments (the detail, the
  // calendar, the chart card). Every clinic role (a doctor their own calendar only, decided in the
  // handler; a support session reads); the changes stay on `appointments.manage`.
  { key: 'appointments.view', sensitive: false },
  // A-05-02 (spec A-05 Permissions; PLT-46): the day's queues. `queue.view` every clinic role (a
  // doctor their own queue only, decided in the handler; a support session reads);
  // `queue.manage` (arrival, walk-ins, order, no-show, delay, tickets, the reception device) and
  // `queue.call` («التالي», recall; A-05-04) every role but the accountant (a doctor their own);
  // `queue.setup.manage` (queue settings, screens; A-05-03, A-05-06) the owner; `queue.offline`
  // (offline reception on a device; A-05-08, A-05-09) the owner, receptionist and assistant.
  { key: 'queue.view', sensitive: false },
  { key: 'queue.manage', sensitive: false },
  { key: 'queue.call', sensitive: false },
  { key: 'queue.setup.manage', sensitive: false },
  { key: 'queue.offline', sensitive: false },
  // A-06-02 (spec A-06 Permissions; PLT-46): billing. `billing.view` every role but the assistant
  // (a doctor their own patients only, decided in the handlers; a support session reads);
  // `billing.charge` (invoices and payments) and `billing.cash.session` (one's own drawer) are
  // sensitive: the receptionist and accountant hold both, the doctor `billing.charge` (switchable)
  // and not the drawer (a toggle, off). Rates, the rate override, a discount above the limit,
  // refunds and voids are sensitive: the owner and the accountant by default, the receptionist
  // only when switched on. Approving close differences: the owner and the accountant. Billing
  // settings, prices and commission rules: the owner.
  { key: 'billing.view', sensitive: false },
  { key: 'billing.charge', sensitive: true },
  { key: 'billing.cash.session', sensitive: true },
  { key: 'billing.rates.manage', sensitive: true },
  { key: 'billing.rates.override', sensitive: true },
  { key: 'billing.discount.above_limit', sensitive: true },
  { key: 'billing.refund', sensitive: true },
  { key: 'billing.void', sensitive: true },
  { key: 'billing.cash.approve', sensitive: false },
  { key: 'billing.setup.manage', sensitive: false },
  // A-07-02 (spec A-07 Permissions; PLT-46), beside `clinical.notes.view` above: vitals, history and
  // attachments (doctor, assistant; the routes from A-07-03); the note, diagnoses, services and
  // signing of one's own visits, never without a doctor role, so not switchable; attaching a file
  // without reading the record (receptionist, doctor, assistant; A-07-08); the clinical settings
  // and hidden attachments (owner; A-07-03, A-07-09).
  { key: 'clinical.intake.write', sensitive: false },
  { key: 'clinical.notes.write', sensitive: false },
  { key: 'clinical.attachments.upload', sensitive: false },
  { key: 'clinical.setup.manage', sensitive: false },
  // A-07-08 (spec A-07 criteria 23, 24): sending a file, and opening one by a link made for oneself.
  // Every clinic role, because files serve several modules: what a purpose needs
  // (`clinical.attachments.upload`, `billing.cash.*`) is checked in the handler, and the route that
  // makes a link carries its own key.
  { key: 'files.use', sensitive: false },
  // A-08-02 (spec A-08 Permissions; OD-261, PLT-46): printing prescriptions and reports already
  // issued (the routes from A-08-04). Sensitive: the doctor and the assistant by default, reception
  // when switched on; not the owner's by their role, who gives it to themselves the same way.
  { key: 'clinical.documents.print', sensitive: true },
  // A-11b-03 (spec A-11b Permissions; OD-276, PLT-46): what the patient sees in the app of one's own
  // documents and visits, and of a treated patient's files. Sensitive: the doctor by default.
  // Switched on for another member it opens nothing: whose paper it is is checked in the handlers.
  { key: 'clinical.release', sensitive: true },
  // B-01-02 (spec B-01a Permissions; OD-331, PLT-46): recording on the dental chart what a dentist
  // calls out, in that dentist's own draft and under one's own name. Sensitive and nobody's by
  // their role: the owner gives it member by member. It opens nothing without
  // `clinical.notes.view` in the visit's branch; notes, diagnoses, «سُجّل خطأً» and signing stay the
  // dentist's (checked in the handler).
  { key: 'dental.chart.assist', sensitive: true },
  // B-02-02 (spec B-02a Permissions; PLT-46): the reduced view of a patient's dental plans, without
  // the chart, a note or a draft, and printing an offer (receptionist, owner, accountant); recording
  // what the patient says of an offer (doctor, receptionist, owner). Amounts also need
  // `billing.view`; who writes a plan is its dentist, by `clinical.notes.write`.
  { key: 'dental.plans.view', sensitive: false },
  { key: 'dental.plans.accept', sensitive: false },
  // A-11a-02 (spec A-11a Permissions; PLT-46): the clinic's public page (owner; a support session
  // reads), and what is offered online (owner and receptionist for the doctors of their branches,
  // a doctor their own only, decided in the handlers).
  { key: 'public.page.manage', sensitive: false },
  { key: 'booking.online.manage', sensitive: false },
  // A-11a-04 (spec A-11a Permissions; PLT-46): answering what patients ask for online, joining the
  // charts it made, and stopping a chart's online booking (owner; receptionist in their branches).
  { key: 'booking.requests.decide', sensitive: false },
  // A-09-02 (spec A-09 Permissions; PLT-46): how a patient's messages stand and the opt-in card;
  // sending by hand and answering requests (the routes from A-09-04); events and texts, sensitive,
  // the owner's (A-09-03); confirming a patient's phone at reception, sensitive. The clinic's number
  // itself is its owner's alone, so its routes carry an owner's key that nobody can be given.
  { key: 'messages.view', sensitive: false },
  { key: 'messages.send', sensitive: false },
  { key: 'messages.setup.manage', sensitive: true },
  { key: 'patients.phone.verify', sensitive: true },
  // A-11b-04 (spec A-11b criteria 38, 39): linking a chart to a patient's app and undoing it.
  { key: 'patients.app_links.manage', sensitive: true },
  // A-12-02 (spec A-12 Permissions; PLT-46): the money reports and every clinic total (the owner
  // and the accountant; sensitive, switchable), and the visit reports (the owner; a doctor their
  // own, decided in the handler). Receivables and installments open with `billing.view`.
  { key: 'reports.finance', sensitive: true },
  { key: 'reports.activity', sensitive: false },
  // A-12-03 (spec A-12 Permissions): a report as a file, beside the report's own right; the doctors'
  // statements, their approval (the owner's) and paying them; a doctor's own approved statements,
  // and the open month, which nobody has until the owner shows it to them.
  { key: 'reports.export', sensitive: true },
  { key: 'commissions.view', sensitive: false },
  { key: 'commissions.approve', sensitive: false },
  { key: 'commissions.pay', sensitive: true },
  { key: 'commissions.own', sensitive: false },
  { key: 'commissions.own_live', sensitive: true },
  // A-12-04 (spec A-12 Permissions; OD-273, OD-274): the clinic's whole record as a file. The
  // owner's alone: nobody can be given it, so it is not a sensitive (switchable) key.
  { key: 'clinic.export', sensitive: false },
] as const satisfies readonly PermissionDefinition[];

export type PermissionKey = (typeof PRODUCTION_PERMISSIONS)[number]['key'];

/**
 * Keys a support session reads with though its synthesised owner role lacks them (OD-245; spec A-07
 * criterion 28, the screen contract's "Support session"): the platform's admin opens the grant with
 * a reason (OD-111), the clinic's owner sees it and may end it, and clinical screens are part of
 * it. Read only, marked and audited as every support request (ADR-0050); no write key may be
 * listed.
 */
export const SUPPORT_READ_KEYS: readonly PermissionKey[] = ['clinical.notes.view'];

/** Injection token of the PermissionCatalogue the guard and the start-up check use. */
export const PERMISSION_CATALOGUE = Symbol('PERMISSION_CATALOGUE');

const KEY = /^[a-z][a-z_]*(\.[a-z][a-z_]*)+$/;

export class UnknownPermissionError extends Error {
  override name = 'UnknownPermissionError';
}

export class PermissionCatalogue {
  readonly #sensitive = new Map<string, boolean>();

  constructor(definitions: readonly PermissionDefinition[]) {
    for (const { key, sensitive } of definitions) {
      if (!KEY.test(key)) throw new UnknownPermissionError(`malformed permission key: ${key}`);
      if (this.#sensitive.has(key)) {
        throw new UnknownPermissionError(`permission key listed twice: ${key}`);
      }
      this.#sensitive.set(key, sensitive);
    }
  }

  has(key: string): key is PermissionKey {
    return this.#sensitive.has(key);
  }

  /** True only for a known key marked sensitive. */
  isSensitive(key: string): boolean {
    return this.#sensitive.get(key) === true;
  }

  keys(): string[] {
    return [...this.#sensitive.keys()];
  }

  sensitiveKeys(): PermissionKey[] {
    return this.keys().filter((key) => this.isSensitive(key)) as PermissionKey[];
  }
}

/** Throws UnknownPermissionError when a role grants a key the catalogue does not list. */
export function assertGrantsKnown(
  catalogue: PermissionCatalogue,
  grants: Readonly<Record<string, readonly string[]>>,
): void {
  const unknown = Object.entries(grants).flatMap(([role, keys]) =>
    keys.filter((key) => !catalogue.has(key)).map((key) => `${role}: ${key}`),
  );
  if (unknown.length > 0) {
    throw new UnknownPermissionError(`grants name unknown keys:\n  ${unknown.join('\n  ')}`);
  }
}
