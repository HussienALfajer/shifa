// What a change of branch does to each clinic page, and who opens it (slice A-13-04; spec A-13 criteria
// 10, 11, 16; OD-328). One row per route of clinic web: a route without a row fails
// `test/a13-routes.test.ts`. `opens` asks what the page itself asks, so nobody is left on, or sent back
// to, a page that would turn them away; it calls the areas' checks when asked, never while the modules
// are still loading.
import { isOwner } from '../account/data.ts';
import { billingAccess } from '../billing/data.ts';
import { mayExport } from '../clinic-export/data.ts';
import { mayOpen as opensClinicDrugs } from '../clinical/clinic-drugs/data.ts';
import { opensVisits, writesNotes } from '../clinical/data.ts';
import { isSupport } from '../guard.ts';
import { sendsMessages } from '../messaging/reception-data.ts';
import { holds } from '../patients/data.ts';
import { reportsAccess } from '../reporting/data.ts';
import { schedulingAccess } from '../scheduling/data.ts';
import type { SessionView } from '../session.ts';
import { isDoctor } from '../verification/data.ts';

/** What stays behind in the branch it was made in. */
export type RecordKind = 'visit' | 'prescription' | 'report';
type Search = Readonly<Record<string, unknown>>;

export interface ClinicRoute {
  /** The page's title, `namespace:key`. */
  name: string;
  opens: (session: SessionView) => boolean;
  /** The record of the branch that the page shows: the page is left with that branch. */
  record?: (search: Search) => RecordKind | null;
  /** The parts of the address that name nothing of the branch; the others are dropped. */
  keeps?: readonly string[];
}

const anyone = () => true;
const key = (name: string) => (session: SessionView) => holds(session, name);
const manages = (session: SessionView) => schedulingAccess(session).manage;
const setsUp = (session: SessionView) => schedulingAccess(session).setup;
const setsQueue = (session: SessionView) => schedulingAccess(session).queueSetup;
const ownHours = (session: SessionView) => schedulingAccess(session).ownOnly;
const setsBilling = (session: SessionView) => {
  const { view, setup } = billingAccess(session);
  return view && setup;
};
const reads = (session: SessionView) => reportsAccess(session).reports;
const readsStatements = (session: SessionView) => reportsAccess(session).statements;
const readsOwn = (session: SessionView) => reportsAccess(session).mine;
const mayPrint = (session: SessionView) =>
  holds(session, 'clinical.documents.print') && !isSupport(session);

export const CLINIC_ROUTES = {
  '/': { name: 'common:navHome', opens: anyone },
  '/account': { name: 'common:navAccount', opens: (s) => !isSupport(s) },
  '/settings': { name: 'common:navClinicSettings', opens: (s) => isOwner(s) },
  '/settings/export': { name: 'clinicExport:title', opens: (s) => mayExport(s) },
  '/team': { name: 'common:navTeam', opens: (s) => isOwner(s) },
  '/branches': { name: 'common:navBranches', opens: (s) => isOwner(s) },
  '/branches/$id/place': { name: 'publicPage:placeOpen', opens: (s) => isOwner(s) },
  // A patient's chart is the clinic's: it stays.
  '/patients': { name: 'patients:pageTitle', opens: key('patients.view') },
  '/patients/verify-phone': {
    name: 'messaging:verifyPageTitle',
    opens: (s) => holds(s, 'patients.phone.verify') && !isSupport(s),
  },
  '/patients/$id': { name: 'common:pageChart', opens: key('patients.view'), keeps: ['tab'] },
  '/patients/$id/merge': {
    name: 'patients:mergeTitle',
    opens: (s) => holds(s, 'patients.merge') && !isSupport(s),
  },
  '/patients/$id/reads': { name: 'patients:readsTitle', opens: key('patients.read_log.view') },
  // From a visit, it goes with the visit; from the chart nothing is written yet.
  '/patients/$id/reports/new': {
    name: 'reports:newReport',
    opens: (s) => writesNotes(s),
    record: (search) => (search['visit'] === undefined ? null : 'visit'),
  },
  '/patients/$id/reports/$reportId': {
    name: 'common:pageReport',
    opens: (s) => writesNotes(s),
    record: () => 'report',
  },
  '/visits/$id': {
    name: 'common:pageVisit',
    opens: key('clinical.notes.view'),
    record: () => 'visit',
  },
  '/visits/$id/prescriptions/$prescriptionId': {
    name: 'common:pagePrescription',
    opens: key('clinical.notes.view'),
    record: () => 'prescription',
  },
  '/visits/unsigned': {
    name: 'clinical:unsigned',
    opens: (s) => opensVisits(s) || holds(s, 'clinical.setup.manage'),
  },
  '/appointments': { name: 'common:navAppointments', opens: key('appointments.view') },
  '/appointments/needs-moving': {
    name: 'appointments:nmTitle',
    opens: key('appointments.manage'),
  },
  '/appointments/requests': {
    name: 'onlineRequests:title',
    opens: (s) => holds(s, 'booking.requests.decide') || isSupport(s),
  },
  '/plan-answers': {
    name: 'planAnswers:title',
    opens: (s) => holds(s, 'dental.plans.accept') || isSupport(s),
  },
  '/queue': { name: 'common:navQueue', opens: key('queue.view') },
  '/queue/mine': {
    name: 'common:navMyQueue',
    opens: (s) => holds(s, 'queue.call') && s.roles.some((r) => r.role === 'doctor'),
  },
  '/queue/calls': { name: 'voice:logTitle', opens: key('queue.view'), keeps: ['from'] },
  '/queue/offline': { name: 'queue:syncPageTitle', opens: key('queue.view') },
  '/messages': { name: 'messaging:tasksTitle', opens: (s) => sendsMessages(s) || isSupport(s) },
  '/messages/follow-ups': {
    name: 'messaging:followTitle',
    opens: (s) => sendsMessages(s) || isSupport(s),
  },
  '/papers': { name: 'printing:papersTitle', opens: mayPrint },
  '/billing': { name: 'billing:homeTitle', opens: (s) => billingAccess(s).view },
  '/billing/rates': {
    name: 'billing:ratesTitle',
    opens: (s) => {
      const { view, rates, support } = billingAccess(s);
      return view && (rates || support);
    },
  },
  '/billing/settings': { name: 'billing:settingsTitle', opens: setsBilling },
  '/billing/services': { name: 'billing:servicesTitle', opens: setsBilling },
  '/billing/commission': { name: 'billing:commissionTitle', opens: setsBilling },
  '/billing/drawer': {
    name: 'billing:drawerTitle',
    opens: (s) => billingAccess(s).view && billingAccess(s).cash,
  },
  '/billing/reviews': {
    name: 'charging:rvTitle',
    opens: (s) => billingAccess(s).view && (holds(s, 'billing.charge') || isSupport(s)),
  },
  '/billing/sessions': {
    name: 'billing:sessionsTitle',
    opens: (s) => billingAccess(s).view && billingAccess(s).approve,
    keeps: ['view'],
  },
  '/reports': { name: 'reporting:title', opens: reads },
  '/reports/files': { name: 'reporting:tabFiles', opens: (s) => reportsAccess(s).export },
  '/reports/$key': { name: 'reporting:title', opens: reads },
  '/reports/statements': { name: 'statements:title', opens: readsStatements, keeps: ['view'] },
  '/reports/statements/$memberId/$month': { name: 'statements:title', opens: readsStatements },
  '/reports/mine': { name: 'statements:mineTitle', opens: readsOwn },
  '/reports/mine/$month': { name: 'statements:mineTitle', opens: readsOwn },
  '/settings/patient-fields': {
    name: 'patients:fieldsTitle',
    opens: key('patients.fields.manage'),
  },
  '/settings/scheduling/hours': { name: 'scheduling:hoursTitle', opens: manages },
  '/settings/scheduling/exceptions': { name: 'scheduling:exceptionsTitle', opens: manages },
  '/settings/scheduling/types': { name: 'scheduling:typesTitle', opens: setsUp },
  '/settings/scheduling/rooms': { name: 'scheduling:roomsTitle', opens: setsUp },
  '/settings/queue': { name: 'scheduling:queueTitle', opens: setsQueue },
  '/settings/screens': { name: 'scheduling:screensTitle', opens: setsQueue },
  // The code is the television's; the branch it is added to is the one shown.
  '/settings/screens/add': { name: 'scheduling:screensTitle', opens: setsQueue, keeps: ['code'] },
  '/settings/voice': { name: 'scheduling:voiceTitle', opens: setsQueue },
  '/settings/clinical': { name: 'clinicalSetup:title', opens: key('clinical.setup.manage') },
  '/settings/clinic-drugs': { name: 'templates:clinicDrugs', opens: (s) => opensClinicDrugs(s) },
  '/settings/consent-texts': {
    name: 'consents:textsTitle',
    opens: (s) => holds(s, 'clinical.setup.manage') || holds(s, 'clinical.notes.view'),
    keeps: ['kind'],
  },
  '/settings/print': { name: 'printing:brandingTitle', opens: key('clinic.settings.manage') },
  '/settings/patient-app': {
    name: 'clinicApp:settingsTitle',
    opens: key('clinic.settings.manage'),
  },
  '/settings/public-page': { name: 'publicPage:pageTitle', opens: key('public.page.manage') },
  '/settings/poster': { name: 'publicPage:tabPoster', opens: key('public.page.manage') },
  '/settings/online-booking': {
    name: 'publicPage:onlineTitle',
    opens: key('booking.online.manage'),
  },
  '/settings/whatsapp': { name: 'messaging:waTitle', opens: (s) => isOwner(s) },
  '/settings/whatsapp/poster': {
    name: 'messaging:posterTitle',
    opens: (s) => !isSupport(s) && (isOwner(s) || holds(s, 'messages.view')),
  },
  '/settings/messages': { name: 'messaging:eventsTitle', opens: key('messages.setup.manage') },
  '/account/hours': { name: 'scheduling:myHoursTitle', opens: ownHours },
  '/account/leave': { name: 'scheduling:myLeaveTitle', opens: ownHours },
  '/account/phrases': { name: 'clinical:phrases', opens: (s) => writesNotes(s) },
  '/account/templates': { name: 'templates:title', opens: (s) => writesNotes(s) },
  '/account/clinic-drugs': { name: 'templates:clinicDrugs', opens: (s) => opensClinicDrugs(s) },
  '/account/print': { name: 'printing:myTitle', opens: (s) => writesNotes(s) },
  '/account/verification': { name: 'verification:title', opens: (s) => isDoctor(s) },
  '/account/public-profile': { name: 'verification:tabProfile', opens: (s) => isDoctor(s) },
} as const satisfies Record<string, ClinicRoute>;

/** The routes that are no page of a clinic: a change of branch there goes home, as it always did. */
export const OUTSIDE_THE_CLINIC: readonly string[] = [
  '/sign-in',
  '/mfa',
  '/about',
  '/setup',
  '/forgot-password',
  '/admin-web',
  '/choose',
  '/consent',
  '/support',
  '/support/ended',
];

export type ClinicPath = keyof typeof CLINIC_ROUTES;

export const isClinicPath = (path: unknown): path is ClinicPath =>
  typeof path === 'string' && Object.hasOwn(CLINIC_ROUTES, path);

export const routeOf = (path: ClinicPath): ClinicRoute => CLINIC_ROUTES[path];

export type AfterBranch =
  | { to: 'stay'; search: Record<string, unknown> }
  /** `why` is said on the home page; null: nothing to say. */
  | {
      to: 'home';
      why: { kind: 'closed'; path: ClinicPath } | { kind: 'left'; record: RecordKind } | null;
    };

/** Where a person on `path` is after only the branch changed; `session` is in the new one. */
export function afterBranchChange(
  path: string | undefined,
  search: Search,
  session: SessionView,
): AfterBranch {
  if (!isClinicPath(path)) return { to: 'home', why: null };
  const route = routeOf(path);
  const record = route.record?.(search) ?? null;
  if (record !== null) return { to: 'home', why: { kind: 'left', record } };
  if (!route.opens(session)) return { to: 'home', why: { kind: 'closed', path } };
  const kept = Object.entries(search).filter(([part]) => route.keeps?.includes(part));
  return { to: 'stay', search: Object.fromEntries(kept) };
}
