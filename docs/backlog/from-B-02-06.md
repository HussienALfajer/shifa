# Backlog: from B-02-06 (the treatment plan in the patient app)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · The plan was not seen on a real phone, with TalkBack, or on an emulator, and no journey runs from the clinic's sending to the answer in the Flutter screen: the server's side is proven by API tests, the app's by widget tests on answers of the same contract. · The owner's trial, or the app's first emulator journey · B-02-06
- **medium** · A patient whose number is not proven must sign out and in again with a WhatsApp code before answering; the drawn step (`app-code`) needs a route that proves the number of a signed-in account. · Before the pilot · B-02-06
- **low** · The kind `consent` opens as a paper with its file; it was tested with a made answer only. · With B-02-09 · B-02-06
- **low** · Choices that were not sent are gone when Android ends the app; they are never written to the phone. · A patient asks · B-02-06
