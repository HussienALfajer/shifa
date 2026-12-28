# Dental chart (B-01): approved screens

Pictures of the working prototype `spikes/s8-charts/prototype` (`vite build --mode visit`), approved by the owner on 2026-12-28. Invented patients only. The bar at the top with the list of states is the preview's, not the product's. The contract is [B-01](../../../docs/specs/dental/B-01-screen-contract.md).

The clinic's screens use the solid mouth; `flat` is its stand-in on a weak device. Whether the app shows the solid mouth too is open (OD-335).

| Pictures | What |
|---|---|
| `clinic-*` | The visit and the patient's chart in each state: open, empty, child, offline, conflict, signed, sent, read only, refused |
| `tooth-chosen`, `bridge`, `will-end`, `extraction-reason`, `phone*`, `tablet`, `dark`, `flat` | Recording |
| `tooth-history`, `old-day*`, `note`, `photo`, `print-*` | Reading back |
| `explain-*` | «شرح للمريض» |
| `send-*` | «ما يراه المريض» |
| `app-*` | «مخطط أسناني» in the patient app |

A state without a picture opens in the prototype at `#case=<state>`.
