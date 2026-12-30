// The shell's pages. Sign-in, the setup link and MFA are the approved screens of A-01-07
// (`auth/`), home is A-13-03's (`home/`); about and admin web are still the placeholders of A-01-06,
// which name the page, who is signed in and the session's state so the journeys can check the shell.
import type { CommonKey } from '@shifa/i18n';
import { Button, Card, CardBody, cn, Icon, SegmentedControl } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AccountPage } from './account/account-page.tsx';
import { SettingsPage } from './account/settings-page.tsx';
import { AnnouncementsPage } from './admin/announcements/announcements-page.tsx';
import { ClinicPage } from './admin/clinic-page.tsx';
import { ClinicalListsPage } from './admin/clinical-lists/lists-page.tsx';
import { ClinicsPage } from './admin/clinics-page.tsx';
import { CreateClinicPage } from './admin/create-clinic-page.tsx';
import { FlagsPage } from './admin/flags/flags-page.tsx';
import { PlacesPage } from './admin/places/places-page.tsx';
import { PlatformMessagingPage } from './admin/platform-messaging-page.tsx';
import { PlaceReviewPage } from './admin/verification/place-review-page.tsx';
import { VerificationQueuePage } from './admin/verification/queue-page.tsx';
import { VerificationReviewPage } from './admin/verification/review-page.tsx';
import { VoicePacksPage } from './admin/voice-packs/packs-page.tsx';
import { CalendarPage } from './appointments/calendar/calendar-page.tsx';
import { NeedsMovingPage } from './appointments/needs-moving/needs-moving-page.tsx';
import { ForgotPasswordPage } from './auth/forgot-password.tsx';
import { MfaPage } from './auth/mfa.tsx';
import { SetupLinkPage } from './auth/setup-link.tsx';
import { SignInPage } from './auth/sign-in.tsx';
import { BillingCommissionPage } from './billing/commission/commission-page.tsx';
import { BillingDrawerPage } from './billing/drawer/drawer-page.tsx';
import { BillingHomePage } from './billing/home/home-page.tsx';
import { BillingRatesPage } from './billing/rates/rates-page.tsx';
import { BillingReviewsPage } from './billing/reviews/reviews-page.tsx';
import { BillingServicesPage } from './billing/services/services-page.tsx';
import { BillingSessionsPage } from './billing/sessions/sessions-page.tsx';
import { BillingSettingsPage } from './billing/settings/settings-page.tsx';
import { BranchesPage } from './branches/branches-page.tsx';
import { ClinicChooserPage } from './chooser/clinic-chooser.tsx';
import { ClinicExportPage } from './clinic-export/export-page.tsx';
import {
  ClinicDrugsSettingsPage,
  MyClinicDrugsPage,
} from './clinical/clinic-drugs/clinic-drugs-page.tsx';
import { ConsentPage } from './clinical/consents/page/consent-page.tsx';
import { ConsentTextsPage } from './clinical/consents/texts/texts-page.tsx';
import { PapersPage } from './clinical/papers/papers-page.tsx';
import { PhrasesPage } from './clinical/phrases/phrases-page.tsx';
import { PrescriptionPage } from './clinical/prescription/prescription-page.tsx';
import { BrandingPage } from './clinical/printing/branding-page.tsx';
import { MyPrintPage } from './clinical/printing/my-print-page.tsx';
import { NewReportPage } from './clinical/reports/new-page.tsx';
import { ReportPage } from './clinical/reports/report-page.tsx';
import { ClinicalSetupPage } from './clinical/setup/setup-page.tsx';
import { TemplatesPage } from './clinical/templates/templates-page.tsx';
import { UnsignedPage } from './clinical/unsigned/unsigned-page.tsx';
import { VisitPage } from './clinical/visit/visit-page.tsx';
import { HomePage } from './home/home-page.tsx';
import { EventsPage } from './messaging/events-page.tsx';
import { FollowUpsPage } from './messaging/follow-ups/follow-ups-page.tsx';
import { PosterPage } from './messaging/poster-page.tsx';
import { TasksPage } from './messaging/tasks/tasks-page.tsx';
import { VerifyPhonePage } from './messaging/verify-phone/verify-phone-page.tsx';
import { WhatsAppPage } from './messaging/whatsapp-page.tsx';
import { OnlineRequestsPage } from './online-requests/requests-page.tsx';
import { PatientAppSettingsPage } from './patient-app/settings/settings-page.tsx';
import { ChartPage } from './patients/chart/chart-page.tsx';
import { FieldsPage } from './patients/fields/fields-page.tsx';
import { MergePage } from './patients/merge/merge-page.tsx';
import { ReadLogPage } from './patients/reads/read-log-page.tsx';
import { PatientsPage } from './patients/search-page.tsx';
import { PlanAnswersPage } from './plan-answers/answers-page.tsx';
import { useShell } from './providers.tsx';
import { OnlineBookingPage } from './public-page/online-page.tsx';
import { BranchPlacePage } from './public-page/place-page.tsx';
import { PagePosterPage } from './public-page/poster-page.tsx';
import { PublicPagePage } from './public-page/public-page.tsx';
import { QueueBoardPage } from './queue/board-page.tsx';
import { MyQueuePage } from './queue/mine/mine-page.tsx';
import { QueueOfflinePage } from './queue/offline-page.tsx';
import { QueueScreenAddPage, QueueScreensPage } from './queue/setup/screens-page.tsx';
import { QueueSettingsPage } from './queue/setup/settings-page.tsx';
import { ReportFilesPage } from './reporting/files/files-page.tsx';
import { ReportsHomePage } from './reporting/home/home-page.tsx';
import { ReportsOnePage } from './reporting/report/report-page.tsx';
import { StatementsPage } from './reporting/statements/list-page.tsx';
import { MyStatementsPage } from './reporting/statements/mine-page.tsx';
import { MyStatementPage, StatementPage } from './reporting/statements/statement-page.tsx';
import type { ShellPages } from './router.tsx';
import { ExceptionsPage, MyLeavePage } from './scheduling/exceptions/exceptions-page.tsx';
import { HoursPage, MyHoursPage } from './scheduling/hours/hours-page.tsx';
import { RoomsPage } from './scheduling/rooms/rooms-page.tsx';
import { TypesPage } from './scheduling/types/types-page.tsx';
import { type SessionView, useSession } from './session.ts';
import { SupportEndedPage } from './support/ended-page.tsx';
import { SupportHandoffPage } from './support/handoff-page.tsx';
import { TeamPage } from './team/team-page.tsx';
import { useText } from './text.ts';
import { type ThemePreference, useThemePreference } from './theme.ts';
import { useSignOut } from './use-sign-out.ts';
import { DoctorProfilePage } from './verification/profile-page.tsx';
import { VerifyPage } from './verification/verify-page.tsx';
import { CallLogPage } from './voice/log/log-page.tsx';
import { VoicePage } from './voice/settings/voice-page.tsx';

export { useText };

const MFA_TEXT: Record<SessionView['mfa'], CommonKey> = {
  none: 'mfaStateNone',
  pending: 'mfaStatePending',
  verified: 'mfaStateVerified',
};

/** Icon credit (OD-65: Solar by 480 Design, CC BY 4.0). Names, not words: not translated. */
export const ICON_CREDIT = {
  iconSet: 'Solar',
  author: '480 Design',
  licence: 'CC BY 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
} as const;

/** LOINC codes the vitals (A-07-07); its licence asks for this notice, word for word. */
export const LOINC_CREDIT = {
  name: 'LOINC®',
  owner: 'Regenstrief Institute, Inc.',
  licenceUrl: 'https://loinc.org/license',
  notice:
    'This material contains content from LOINC (http://loinc.org). LOINC is copyright © Regenstrief Institute, Inc. and the Logical Observation Identifiers Names and Codes (LOINC) Committee and is available at no cost under the license at http://loinc.org/license. LOINC® is a registered United States trademark of Regenstrief Institute, Inc.',
} as const;

const LINK =
  'rounded-control text-text-link outline-none hover:underline focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus';

function Page({
  title,
  back,
  children,
}: {
  title: CommonKey;
  /** The way back, above the title. */
  back?: ReactNode;
  children: ReactNode;
}) {
  const text = useText();
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
      {back}
      <h1 className="text-heading-lg">{text(title)}</h1>
      <Card>
        <CardBody>
          <div className="flex flex-col gap-4 text-body">{children}</div>
        </CardBody>
      </Card>
      <ThemeChoice />
    </main>
  );
}

function ThemeChoice() {
  const text = useText();
  const { preference, setPreference } = useThemePreference();
  return (
    <SegmentedControl
      aria-label={text('theme')}
      value={preference}
      onValueChange={(next) => {
        setPreference(next as ThemePreference);
      }}
      items={[
        { value: 'light', label: text('themeLight') },
        { value: 'dark', label: text('themeDark') },
        { value: 'system', label: text('themeSystem') },
      ]}
    />
  );
}

function SignOutButton() {
  const text = useText();
  const signOutNow = useSignOut();
  return (
    <Button variant="secondary" onClick={signOutNow}>
      {text('signOut')}
    </Button>
  );
}

/** What the session still needs, and the way out. The idle warning is the root's dialog. */
function SessionSummary({ session }: { session: SessionView }) {
  const text = useText();
  return (
    <div data-testid="signed-in" className="flex flex-col gap-2">
      <p data-testid="mfa-state" data-mfa={session.mfa} data-required={String(session.mfaRequired)}>
        {text(MFA_TEXT[session.mfa])}
        {session.mfaRequired && session.mfa !== 'verified' ? ` ${text('mfaRequiredNote')}` : ''}
      </p>
      <div>
        <SignOutButton />
      </div>
    </div>
  );
}

/** Where no menu holds «خروج»: a clinic's member signs out from the menu (spec A-13 criterion 19). */
function CurrentSession() {
  const { shell } = useShell();
  const state = useSession(shell);
  return state?.kind === 'signed-in' && state.session.tenantId === null ? (
    <SessionSummary session={state.session} />
  ) : null;
}

/** Back to «حسابي», where the page is opened from (A-13-03); a support session has none. */
function AboutBack() {
  const text = useText();
  const { shell } = useShell();
  const state = useSession(shell);
  if (state?.kind !== 'signed-in' || state.session.tenantId === null) return null;
  const { support } = state.session;
  return (
    <Link
      to={support ? '/' : '/account'}
      className={cn(LINK, 'inline-flex items-center gap-1 self-start text-data')}
    >
      <Icon name="arrow-back" size="sm" />
      {text(support ? 'homeTitle' : 'aboutBack')}
    </Link>
  );
}

function AboutPage() {
  const text = useText();
  const { version } = useShell();
  return (
    <Page title="aboutTitle" back={<AboutBack />}>
      <p>{text('appName')}</p>
      <p data-testid="app-version">{text('aboutVersion', { version })}</p>
      <p data-testid="icon-credit">
        {text('aboutIcons', ICON_CREDIT)}{' '}
        <a className={LINK} href={ICON_CREDIT.licenceUrl} rel="noreferrer noopener" target="_blank">
          {text('aboutLicence')}
        </a>
      </p>
      <div data-testid="loinc-credit" className="flex flex-col gap-2">
        <p className="m-0">
          {text('aboutCodes', { name: LOINC_CREDIT.name, owner: LOINC_CREDIT.owner })}{' '}
          <a
            className={LINK}
            href={LOINC_CREDIT.licenceUrl}
            rel="noreferrer noopener"
            target="_blank"
          >
            {text('aboutLicence')}
          </a>
        </p>
        <p lang="en" dir="ltr" className="m-0 text-caption leading-body text-text-muted">
          {LOINC_CREDIT.notice}
        </p>
      </div>
      <CurrentSession />
    </Page>
  );
}

function AdminWebPage() {
  const text = useText();
  return (
    <Page title="adminWebTitle">
      <p>{text('adminWebBody')}</p>
      <CurrentSession />
    </Page>
  );
}

function NotFoundPage() {
  const text = useText();
  return (
    <Page title="notFound">
      <Link to="/">{text('homeTitle')}</Link>
    </Page>
  );
}

export const shellPages: ShellPages = {
  signIn: SignInPage,
  mfa: MfaPage,
  home: HomePage,
  about: AboutPage,
  setup: SetupLinkPage,
  forgotPassword: ForgotPasswordPage,
  choose: ClinicChooserPage,
  adminWeb: AdminWebPage,
  account: AccountPage,
  settings: SettingsPage,
  team: TeamPage,
  branches: BranchesPage,
  patients: PatientsPage,
  patient: ChartPage,
  patientMerge: MergePage,
  patientReads: ReadLogPage,
  patientFields: FieldsPage,
  appointments: CalendarPage,
  needsMoving: NeedsMovingPage,
  queueBoard: QueueBoardPage,
  myQueue: MyQueuePage,
  queueSettings: QueueSettingsPage,
  queueScreens: QueueScreensPage,
  queueScreenAdd: QueueScreenAddPage,
  voiceSettings: VoicePage,
  callLog: CallLogPage,
  queueOffline: QueueOfflinePage,
  billingHome: BillingHomePage,
  billingRates: BillingRatesPage,
  billingSettings: BillingSettingsPage,
  billingServices: BillingServicesPage,
  billingCommission: BillingCommissionPage,
  billingDrawer: BillingDrawerPage,
  billingSessions: BillingSessionsPage,
  billingReviews: BillingReviewsPage,
  visit: VisitPage,
  prescription: PrescriptionPage,
  reportNew: NewReportPage,
  report: ReportPage,
  phrases: PhrasesPage,
  unsigned: UnsignedPage,
  clinicalSetup: ClinicalSetupPage,
  templates: TemplatesPage,
  myClinicDrugs: MyClinicDrugsPage,
  clinicDrugs: ClinicDrugsSettingsPage,
  patientAppSettings: PatientAppSettingsPage,
  branding: BrandingPage,
  consentTexts: ConsentTextsPage,
  myPrint: MyPrintPage,
  papers: PapersPage,
  publicPage: PublicPagePage,
  poster: PagePosterPage,
  onlineBooking: OnlineBookingPage,
  branchPlace: BranchPlacePage,
  verification: VerifyPage,
  myPublicProfile: DoctorProfilePage,
  reportsHome: ReportsHomePage,
  reportFiles: ReportFilesPage,
  reportsOne: ReportsOnePage,
  statements: StatementsPage,
  statement: StatementPage,
  myStatements: MyStatementsPage,
  myStatement: MyStatementPage,
  clinicExport: ClinicExportPage,
  whatsapp: WhatsAppPage,
  messagingEvents: EventsPage,
  messagingPoster: PosterPage,
  messagingTasks: TasksPage,
  messagingFollowUps: FollowUpsPage,
  onlineRequests: OnlineRequestsPage,
  planAnswers: PlanAnswersPage,
  verifyPhone: VerifyPhonePage,
  schedulingHours: HoursPage,
  schedulingExceptions: ExceptionsPage,
  schedulingTypes: TypesPage,
  schedulingRooms: RoomsPage,
  myHours: MyHoursPage,
  myLeave: MyLeavePage,
  consentPage: ConsentPage,
  supportHandoff: SupportHandoffPage,
  supportEnded: SupportEndedPage,
  clinics: ClinicsPage,
  createClinic: CreateClinicPage,
  clinic: ClinicPage,
  flags: FlagsPage,
  announcements: AnnouncementsPage,
  places: PlacesPage,
  platformMessaging: PlatformMessagingPage,
  clinicalLists: ClinicalListsPage,
  verificationQueue: VerificationQueuePage,
  verificationReview: VerificationReviewPage,
  placeReview: PlaceReviewPage,
  voicePacks: VoicePacksPage,
  notFound: NotFoundPage,
};
