// What the global setup hands the test workers, through their environment (never a file): the
// app origins, the database URL for session surgery and the seeded people with their one-time
// setup tokens. Nothing here is logged.

export interface SeededPerson {
  phone: string;
  token: string;
}

export interface Seeded {
  superAdmin: SeededPerson;
  /** A second super admin, for the A-01-07 journeys: enrols through the screens, then seeds. */
  journeyAdmin: SeededPerson;
  /** A third super admin, for the A-01-10 journeys: creates a clinic on admin web's screens. */
  accountAdmin: SeededPerson;
  /** A fourth super admin, for the A-01-08 team journeys: creates their clinics through the API. */
  teamAdmin: SeededPerson;
  /** A fifth super admin, for the A-02-08 clinic page tabs: creates a clinic through the API. */
  tabsAdmin: SeededPerson;
  /** A sixth super admin, for the A-02-09 journeys: flags, announcements, cities and areas. */
  consoleAdmin: SeededPerson;
  /** A seventh super admin, for the A-02-10 journeys seen in clinic web. */
  clinicWebAdmin: SeededPerson;
  /** An eighth super admin, for the A-10-04 journeys: publishes a voice pack. */
  voiceAdmin: SeededPerson;
  /** A ninth super admin, for the A-09-05 journeys: links the platform's number. */
  messagingAdmin: SeededPerson;
  /** A tenth super admin, for the A-11a-03 journey: verifies a doctor, moves a clinic's address. */
  verifyAdmin: SeededPerson;
  /** A later super admin, for the A-10-05 voice packs. */
  packsAdmin: SeededPerson;
  /** A twelfth super admin, for the A-12-06 export journey: suspends its clinic. */
  exportAdmin: SeededPerson;
  /** A thirteenth super admin, for the A-11a-05 journeys: verifies doctors, links the number. */
  bookingAdmin: SeededPerson;
  /** The A-11b-05 journeys': verifies the doctor, links the platform's number. */
  turnsAdmin: SeededPerson;
  /** The A-11b-06 journeys': links the platform's number. */
  patientsAdmin: SeededPerson;
  /** The B-01-05 journeys': gives a clinic the dental chart, verifies its dentist. */
  dentalAdmin: SeededPerson;
  /** The B-01-07 journeys': the same of another clinic, and links the platform's number. */
  explainAdmin: SeededPerson;
  /** The B-02-03 journeys': gives a clinic the dental chart. */
  plansAdmin: SeededPerson;
  /** The B-02-05 journeys': the same of another clinic, and links the platform's number. */
  deskAdmin: SeededPerson;
  /** The B-02-08 journeys': gives a clinic the dental chart. */
  chargesAdmin: SeededPerson;
  /** The B-02-10 journeys': the same, and records the reviews of Shifa's consent texts. */
  consentsAdmin: SeededPerson;
  clinics: { tenantId: string; owner: SeededPerson }[];
}

export interface RunUrls {
  clinic: string;
  admin: string;
  api: string;
  /** The public site's own name; a clinic's page is `<address>.` in front of its host. */
  site: string;
  /** Superuser URL of the harness database the API runs on (throwaway container). */
  database: string;
  /** Where support/phone.ts acts on a phone with WhatsApp (A-09-05). */
  whatsapp: string;
}

/**
 * The messages' clinic's owner (A-09-05): fixed, not seeded, because the API is started with the
 * phones that may receive a message. Synthetic, as every number here.
 */
export const MESSAGING_OWNER_PHONE = '+963930004418';

/** A patient of reception's messages (A-09-06), fixed for the same reason: a reminder reaches them. */
export const REMINDED_PATIENT_PHONE = '+963930005518';

/** The backend's one stdout line once everything answers: this prefix, then JSON. */
export const READY_PREFIX = 'SHIFA_E2E_READY ';

export const RUN_ENV = 'SHIFA_E2E_RUN';
export const SEED_ENV = 'SHIFA_E2E_SEED';

function read(name: string): unknown {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set: run the journeys through playwright.config.ts`);
  return JSON.parse(value);
}

export const urls = (): RunUrls => read(RUN_ENV) as RunUrls;
export const seeded = (): Seeded => read(SEED_ENV) as Seeded;
