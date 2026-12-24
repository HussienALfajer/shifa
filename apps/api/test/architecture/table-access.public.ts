// The tables of doctors' verification, the public page and the online rules for
// table-access.test.ts (spec A-11a; ADR-0063; slice A-11a-02).
export const PUBLIC_OWNED: Readonly<Record<string, readonly string[]>> = {
  // A person's papers and request, the platform's decision, and what a clinic may read of it
  verification: ['doctorVerification', 'verificationPaper', 'doctorProfile', 'auditEvent'],
  'public-page': [
    'publicPage',
    'publicAddress',
    'publishedClinic',
    'publicVisitDaily',
    'doctorListing',
    'doctorPhoto',
    'onlineRule',
    'auditEvent',
  ],
};

export const PUBLIC_EXCEPTIONS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  branches: {
    branchPlaceCheck:
      'a published clinic’s branch goes to the platform’s look again when its place changes (A-11a criterion 50)',
    publicPage: 'read: only a published clinic’s places are looked at (A-11a criterion 50)',
  },
  verification: {
    branch: 'read: the city the request was sent from, the session’s branch’s (A-11a criterion 48)',
    branchPlaceCheck: 'the super admin’s look at a branch’s place, and its answer (A-11a 50)',
    city: 'read: the queue names the city of a request and of a branch (A-11a criterion 48)',
    tenant: 'read: the queue names the clinic of a request and of a branch (A-11a criterion 48)',
  },
  'public-page': {
    branch: 'read: the page shows the clinic’s branches (A-11a criterion 11)',
    city: 'read: the page names each branch’s city (A-11a criterion 11)',
    doctorProfile: 'the doctor’s own text and photo, for every clinic (A-11a criterion 9)',
    membership: 'read: the clinic’s active doctors, the only ones it may show (A-11a criterion 8)',
    roleAssignment: 'read: who holds the doctor role (A-11a criterion 8)',
    tenant: 'read: the clinic’s name and whether it is suspended (A-11a criteria 8, 11)',
  },
};

export const PUBLIC_WRITES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  branches: {
    branchPlaceCheck: 'sends the place to the platform; answering it is the platform’s alone',
  },
  verification: {
    branchPlaceCheck: 'the platform’s answer, in a place action (withPlatformAdmin())',
  },
  'public-page': {
    doctorProfile: 'the text and the photo only; the standing is the verification module’s',
  },
};
