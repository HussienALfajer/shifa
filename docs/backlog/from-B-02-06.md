# Backlog: from B-02-06 (the treatment plan in the patient app)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · The plan was not seen on a real phone, with TalkBack, or on an emulator, and no journey runs from the clinic's sending to the answer in the Flutter screen: the server's side is proven by API tests, the app's by widget tests on answers of the same contract. · The owner's trial, or the app's first emulator journey · B-02-06
- **low** · Choices that were not sent are gone when Android ends the app; they are never written to the phone. · A patient asks · B-02-06
- **low** · A paper with a `mark` this version does not know empties the whole of «ملفي»: only an unknown kind is passed over. Read an unknown mark as none. · Before the server adds a mark · audit of B-02
- **low** · A withdrawn consent says so inside its PDF alone: neither the list nor the page title of the app does, so a screen reader never says it. · With the next change of `Paper` · audit of B-02
- **low** · The patient's copy of a plan has no word for "done without a yes"; the app says it in neutral words. An optional `unaccepted` would let it say which. · A patient or a dentist asks · audit of B-02
