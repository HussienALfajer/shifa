# ADR-0063: The patient's account lives outside the clinics, and the public listing is a published copy

Status: Accepted (owner, 2026-12-24, with spec A-11) · Date: 2026-12-24 · Deciders: product owner (with Claude) · Relates to: [ADR-0004](0004-postgresql-pooled-tenancy-rls.md), [ADR-0006](0006-one-organisation-model.md), [ADR-0010](0010-web-apps-stack.md), [ADR-0016](0016-identity-better-auth-reverse-whatsapp.md), [ADR-0043](0043-database-roles-auth-and-platform.md), [ADR-0062](0062-clinic-export-by-table-classification.md)

## Context
Until now every request came from a member of one clinic or from the platform. A-11 adds two others: an anonymous visitor who searches across clinics, and a patient whose appointments and papers sit in several clinics. Row-level security knows one clinic per transaction, and invariant 1 says that no request reads another clinic's rows.

## Decision
- **The account is global.** Person, family members, devices, consents, favourites and self-reported health are platform tables with policies on the signed-in person. They hold no clinic data.
- **A link joins a family member to one chart in one clinic**, with its access (appointments, or also the medical file) and the consent behind it. The link is a row of that clinic, so the clinic sees and ends it.
- **A patient is a third kind of principal,** with its own session and its own database role. It has no staff permission and reaches no staff route.
- **Clinic rows are read clinic by clinic,** one transaction each, with the clinic *and* the person set, under policies that admit only rows of charts linked to that person, and medical rows only where the link says so. No query spans clinics; lists are joined in the API.
- **Which clinics a person has links in** is answered by one narrow function returning ids only, as ADR-0051 does for counts.
- **Search reads a published copy:** a global table with public fields only, written by the clinic's own publish and change events, and removed when a condition ends. Free times are computed live in the chosen clinic and answer times only.
- **A visitor writes nothing to a clinic** before a phone is proven. Holds are global rows without personal data and do not bind staff.

## Consequences
+ Invariant 1 stays as it is; a mistake in a patient route meets a policy, not only a check in code.
+ A clinic's export carries its links and never the person's account.
− A patient in five clinics costs five short transactions on the home page; the app's cache and paging carry it.
− The published copy can lag; the limit is 60 s, and booking checks the clinic's own state again.
− Each table a patient may read needs a second policy and its isolation cases.

## Alternatives considered
- Patient rows inside each clinic only: no family across clinics, and a sign-in for each clinic.
- A role that reads across clinics for the patient's lists: one wrong condition would open every clinic.
- Access checked in the API alone, under the staff role: no second barrier behind a mistake.
- Search over the clinics' own tables: the public would touch tenant tables, and slowly.

## Sources
Specs [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), [A-11b](../specs/patient-app/A-11b-patient-app.md); [RN-05 §1, §2], [RN-04 §7].
