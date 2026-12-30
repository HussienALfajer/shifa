# Backlog: from B-02-05 (sending a plan, reception and booking, the screens)

Status: Living · One line per item: severity (`high`, `medium`, `low`) · what · when · source. Rules: [README](README.md)

- **medium** · After a clinic loses `pack.dental`, reception, the accountant and the owner no longer see the tab «الخطط» of a patient who has plans; they open one only from «ردود جديدة من التطبيق» or an address with `?tab=plans`. The page needs a word from the server that the patient has plans, as the clinical summary gives the dentist. · Before the first clinic stops paying for the dental pack · B-02-05, review
- **low** · A row of «ردود جديدة من التطبيق» does not say which of several treatments the standing appointment is of, nor what else is booked in it: `AppAnswerRow.takesBack` holds its id and start alone. The row sends the member to the plan first. · When the contract of the list is next changed · B-02-05
- **low** · The texts of the plan from B-02-03 speak of every patient as a man («سجّل رد المريض», «ينتظر المريض», «ما قبله المريض»); those of B-02-05 follow the patient's sex, and `usePlanWords(patient)` gives it to every key of `dentalPlans`. · When those texts are next changed · B-02-05, critic
