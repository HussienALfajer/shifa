# Backlog: left by the identity fixes of the Phase A audit

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · A person who asked for an account by a clinic's word is not told that its holder refused, and the holder's notice that a new phone asks stays in the inbox after the refusal. Say both. · When the patient app's notices are next touched, before the first real patient · audit-identity
- **medium** · No test on a device shows that a push arriving while the app is closed does not refuse a waiting request (`x-shifa-own-work`). · The real-phone run before the store release · audit-identity
- **low** · The line in the inbox and the push that say a deletion has begun are written after the commit (`account-endings.ts`), as those of a new device are: both are lost if the server stops between the two. · When `account-pushes.ts` is next edited · audit-identity
- **low** · Browser sessions that a member's word opened before ADR-0069 do not keep their clinic. None exist in production. · Before a database that holds such sessions goes live: end them · audit-identity
