# Backlog: left by the identity fixes of the Phase A audit

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · A person who asked for an account by a clinic's word is told only on the page that waits, by no notice, that its holder refused; and the holder's inbox says that opening the app stops the request, not that it was stopped. Say both. · When the patient app's notices are next touched, before the first real patient · audit-identity
- **medium** · No test on a device shows that a push arriving while the app is closed does not refuse a waiting request (`x-shifa-own-work`). · The real-phone run before the store release · audit-identity
- **low** · The line in the inbox and the push that say a deletion has begun are written after the commit (`account-endings.ts`), as those of a new device are: both are lost if the server stops between the two. · When `account-pushes.ts` is next edited · audit-identity
- **low** · Browser sessions that a member's word opened before ADR-0069 do not keep their clinic. None exist in production. · Before a database that holds such sessions goes live: end them · audit-identity
- **medium** · Reception records the consent for an adult relative's account without a word when its number is not the one it was linked with (`linkPhoneKey` against `link.phoneHmac`). A warning, not a refusal: relatives have their own numbers. · When the account card is next edited · audit-identity
- **low** · Starting a sign-in by WhatsApp from the page that waits replaces the kept request once a code is asked for: if no message can be sent, the day is lost. Keep the waiting request until the other one opens. · When `sign_in.dart` is next edited · audit-identity
- **low** · On a phone the button of a `Callout` stands beside the text and leaves it a narrow column. Put it below on small screens; the shared component changes on many screens and their baselines. · With the next change of `packages/ui/src/callout` · audit-identity
- **low** · In the inbox a long title breaks inside a word at 320 px and 200 % text. · When the inbox is next edited · audit-identity
