# Dental chart (B-01): approved screens

Pictures of the working prototype `spikes/s8-charts/prototype` (`vite build --mode visit`), approved by the owner on 2026-12-28. Invented patients only. The bar at the top with the list of states is the preview's, not the product's. The contract is [B-01](../../../docs/specs/dental/B-01-screen-contract.md).

The clinic's screens use the solid mouth; `flat` is its stand-in on a weak device. The app shows a still picture of the solid mouth (OD-335), whose drawing the owner approved on 2026-12-29; its pictures here are of the built screen (B-01-08) and replace the flat drawings of 2026-12-28. `send-preview` still shows the flat one: the built preview has the same still picture.

| Pictures | What |
|---|---|
| `clinic-*` | The visit and the patient's chart in each state: open, empty, child, offline, conflict, signed, sent, read only, refused |
| `tooth-chosen`, `bridge`, `will-end`, `extraction-reason`, `phone*`, `tablet`, `dark`, `flat` | Recording |
| `tooth-history`, `old-day*`, `note`, `photo`, `print-*` | Reading back |
| `explain-*` | «شرح للمريض» |
| `send-*` | «ما يراه المريض» |
| `app-*` | «مخطط أسناني» in the patient app |

A state without a picture opens in the prototype at `#case=<state>`.
