# Treatments, plans, money and consents (B-02): approved screens

Pictures of the working prototype `spikes/s8-charts/prototype` (`vite build --mode plans`), of 2026-12-29. Invented patients and prices only. The contract is [B-02](../../../docs/specs/dental/B-02-screen-contract.md); who approved what is in [B-02-01](../../../docs/slices/B-02-01-design-and-screen-contract.md).

| Pictures | What |
|---|---|
| `list*` | «الأسعار والخدمات»: treatments and their prices |
| `none`, `make*`, `draft`, `add*`, `discount*`, `offer*`, `answer*`, `paper`, `send`, `accepted`, `part`, `expired`, `newer`, `impossible`, `declined`, `completed`, `stopped`, `several`, `left`, `conflict`, `read`, `no-*`, `loading`, `error`, `denied` | The plan at the dentist |
| `desk*`, `home`, `answers*` | Reception; the answers from the app |
| `today*`, `agree*`, `account*`, `stop-*`, `stop`, `review*` | Charging, installments, stopping, the review list |
| `consent*`, `warn*`, `view*` | Consents at the dentist |
| `page*` | What the patient holds: the tablet, locked to one consent |
| `texts*`, `admin-*` | The texts of consents, in the clinic and at Shifa |
| `app-*` | «خطة العلاج» in the patient app; `-big` is large text |

A state opens in the prototype at `#case=<picture's name>`.
