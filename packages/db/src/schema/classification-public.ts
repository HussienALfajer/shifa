// The verification and public-page tables of the classification (spec A-11a; ADR-0063; slice
// A-11a-02), apart from classification.ts to keep that file within the length limit.
import type { TableClassification } from './classification.ts';

const PERSON =
  'of the person, for every clinic they work in (A-11a criterion 2); no clinic data. shifa_app reaches the signed-in person’s own rows (app.user_id)';

export const PUBLIC_TABLES = {
  doctor_verification: {
    kind: 'global',
    reason: `what a doctor sent for verification and what was decided, ${PERSON}, and no clinic reads it`,
    roleAccess: {
      doctor_verification_platform_read:
        'the super admin’s queue, search, one request and the licences given twice, only in a verification action (A-11a criteria 3, 4, 63)',
      doctor_verification_platform_decide:
        'shifa_platform marks a request opened and records its decision, only in those actions, in its own name (A-11a criteria 3, 48, 51)',
      doctor_verification_platform_told:
        'the platform’s daily job marks which licence end a doctor was told of, only in verification.licences_told (A-11a criterion 48)',
    },
  },
  doctor_profile: {
    kind: 'global',
    reason: `a doctor’s standing, approved name and specialty, public text and photo id, ${PERSON}; a clinic reads those of its own active members`,
    roleAccess: {
      doctor_profile_platform_read:
        'the super admin sees the state and approved values beside a request, only in a verification action (A-11a criterion 3)',
      doctor_profile_platform_decide:
        'shifa_platform alone writes a standing and the approved values, only in a decision (A-11a criteria 3, 4, 51)',
    },
  },
  verification_paper: {
    kind: 'global',
    reason: `an identity paper, degree or licence: its state and its wrapped key, the bytes being in the platform’s own store, ${PERSON}; no clinic, support session or export reads it`,
    roleAccess: {
      verification_paper_platform_read:
        'the super admin opens a doctor’s papers, and the deletion job finds the ones due, only in a verification action (A-11a criteria 3, 5)',
      verification_paper_platform_decide:
        'shifa_platform accepts or returns a paper, sets when it goes, and marks it deleted, only in those actions (A-11a criteria 1, 5)',
    },
  },
  doctor_photo: {
    kind: 'global',
    reason: `a doctor’s public photo, ${PERSON}; a clinic reads those of its own active members, to show them`,
  },
  public_address: {
    kind: 'global',
    reason:
      'the public web address of each clinic and those it had (A-11a criteria 7, 44); public by nature. shifa_app adds its own clinic’s first one only',
    roleAccess: {
      public_address_platform_read:
        'the super admin sees and changes a clinic’s address, only in clinic.address_viewed and clinic.address_changed (A-11a criterion 7)',
      public_address_platform_add:
        'shifa_platform gives a clinic another address only in clinic.address_changed',
      public_address_platform_retire:
        'shifa_platform turns the current address into a redirect only in clinic.address_changed',
    },
  },
  published_clinic: {
    kind: 'global',
    reason:
      'the published copy strangers read (ADR-0063): public fields of listed doctors and branches and the ids that refresh it; no patient data. shifa_app writes its own clinic’s copy only',
  },
  public_page: { kind: 'tenant' },
  doctor_listing: { kind: 'tenant' },
  online_rule: { kind: 'tenant' },
  public_visit_daily: { kind: 'tenant' },
  branch_place_check: {
    kind: 'tenant',
    roleAccess: {
      branch_place_check_platform_read:
        'the super admin’s queue of published branches’ places, their public fields only, across clinics, only in a verification or place action (A-11a criteria 4, 50)',
      branch_place_check_platform_decide:
        'shifa_platform answers a place only in place.checked or place.returned, in its own name (A-11a criterion 50)',
    },
  },
} satisfies TableClassification;
