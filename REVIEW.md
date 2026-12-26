# Review checklist

What every review of Shifa looks for. `reviewer` and `security-reviewer` read this first; what each adds is in its own file. When a review runs and what follows from it: `docs/process/development-workflow.md` §2 and §3.

## Severity
- **Blocking**: a clinic or a patient would be harmed, or the slice does not do what its spec says. Always, when it can really happen:
  - one clinic reads or changes another clinic's rows;
  - a chart is read without a trace, or patient data reaches a log, an error, a URL or a test snapshot;
  - money is wrong: float arithmetic, a missing currency or rate snapshot, rounding other than the billing doc's;
  - the wrong side or the wrong tooth; a signed note changed;
  - an allergy or interaction shown as clear when it was not checked;
  - a migration that destroys data, or an offline write lost or applied twice.
- **High, medium**: real harm that is narrower, rarer or can be undone.
- **Low, nit**: at most 3 in total; say how many more there are. No praise, no summary of the diff.

## A finding
`file:line`, the scenario that fails (inputs, then the wrong result), and the fix. Confirm it yourself first: read the whole code path, or run one targeted test. If it does not survive, leave it out. "No findings" is a good answer.

## Check
- Every criterion and contract row the slice names is met, and proven as the spec's verification contract asks.
- Tenant scope: every query on a tenant table runs inside the tenant context; a new table has its policies and isolation case.
- Permissions: a new route is in the route matrix with the right roles; nothing is checked only in the interface.
- Clinical and money changes go through the audited path; payments and finished procedures are voided with a reason, never deleted.
- Migrations follow expand → migrate → contract.
- Tests assert behaviour and would fail if it broke. Red then green on one commit has a named cause.
- Locked tests (OD-148): compare each with its first locked commit. A change is listed under "Locked test changes" with a valid reason (lint or format only, or behaviour that the spec, an open decision or a confirmed review finding shows is wrong) and deletes, skips or loosens no assertion. Anything else is blocking.

## Who we defend against
The threat model is `docs/security/threat-model.md` (one page, read it). In short:
- a curious staff member who opens charts that are not theirs;
- a stolen or shared tablet that is still signed in;
- a phone number the network gave to someone else;
- a stranger abusing public booking: spam, enumeration, message costs;
- a support session that reaches more than it should.

## Skip
Generated clients, snapshots, goldens, lockfiles, and whatever the formatter, the linters, the type checker and the architecture tests already enforce.
