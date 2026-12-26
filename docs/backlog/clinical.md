# Backlog: clinical (visits, prescriptions, printing, patient files)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · Prints of papers and tickets check who asked before the layout, not after it, so a patient's paper can open after a switch or sign-out. Pass stillHere to printHtml in clinical/papers and give printPage the same. · **now** · A-12-05
- **medium** · A PDF in a patient's file opens in the browser's own reader: a link inside it can take the app's tab to another site (the browser asks first), and phones without a reader need a separate window. Use pdf.js without links. · When the file viewer is next touched, or a clinic reports it · A-07-14
- **medium** · An allergy recorded on another device does not reach an open prescription until its next save: writes to the history send no signal. · When history.service.ts or the visit signals are next touched · A-08-06
- **medium** · owner question · Signing out offline with unsent notes puts «احذف واخرج» first and shows a disabled main button; «اخرج وأبقِها على الجهاز» is secondary. Draw it again with keeping as the main action. · When the sign-out question is next drawn · A-08-08
- **low** · Below about 100 kbit/s a 1 MiB upload chunk does not arrive within the 30 s request limit, so no file can be sent; the server may name a smaller chunk. · When the pilot's network figures are in · A-07-08
- **low** · Upload start, commit and attach do not name the member and clinic they were made for; the queue asks /auth/session first, but a clinic switch in another tab at that moment slips through. The server should refuse a mismatch. · When the upload or attachment contract is next changed · A-07-14
- **low** · One member's device key cannot be replaced alone: only a change of AUTH_HMAC_KEY for everybody does it. Add an epoch per member to the key, with an audit event. · When a member's device key must be revoked, or ADR-0057 is next changed · A-07-16
- **low** · «الفروق» between two drug-list versions shows drugs that moved group, but not a change of the groups themselves. · Before a second drug-list version is reviewed · A-08-02
- **low** · Undoing a bundle does not restore the plan's «منسوخ من» mark that applying it removed, so copied words read as the doctor's own. · When visit-bundles.service.ts is next touched · A-08-05
- **low** · A bundle line that meets an allergy recorded while the dialog is open is still added; the screen says so and issuing asks for a reason, but the apply could answer 409 and show the preview again. · When bundles are next touched · A-08-07
- **low** · «أوراق اليوم» says «طُبعت» without the time it is drawn with: TodayDocument.printed is a yes or no. · When «أوراق اليوم» is next changed · A-08-08
- **low** · A clinic owner who is not a doctor has no list of what a doctor who left had released to patients; each paper or summary must be found from its chart or visit to be taken back (OD-293). · When a clinic asks, or releases are next drawn · A-11b-04
