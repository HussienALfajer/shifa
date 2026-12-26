# Backlog: left by the audit fixes of the clinical part and the reception day

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · A waiting row that the 36-hour close leaves open (OD-312: a leave or closure, something in a visit, a doctor still working at midnight) stays «في الانتظار» for good: only the calendar of its day shows it, no move is allowed on another day, and the patient app keeps it among the upcoming ones. Build the two parts proposed in OD-312 once the owner answers; the second needs a drawing. · Before the pilot · audit SCH-04
- **medium** · The follow-ups report counts a booking that passed under a leave or a closure as missed by the patient. · When the reports are next touched, before the pilot · audit SCH-06
- **low** · owner question · A booking that passed under a leave or a closure leaves «مواعيد تحتاج نقلاً» after 30 days and stays «محجوز» for good (LOOK_BACK_MS in appointments/absence.ts). · With OD-313 · audit SCH-06
- **low** · owner question · A leave entered by mistake cannot be removed after its day, so the patients who missed that day are never recorded as absent. · With OD-313 · audit SCH-06
- **low** · owner question · Booked rows of the board have no manual «لم يحضر»; the appointment's detail has it. Offer it in the row's menu too? · With the next owner questions on the queue · A-05-11
- **low** · A receptionist of one branch who edits the leave of a doctor who also works elsewhere reads «تعذّر حساب الأثر الآن»; the answer is 403 branch_not_held (leave-reach.ts) and saving is refused too. Hide the edit, or say the reason. · When the exceptions page is next touched · audit SCH-06
- **low** · Moving a queue number to another type in the same shift writes a history row «3 → 3». · When the appointment's history is next touched · audit SCH-07
- **low** · The audit row patient.merged does not name the clinic fields whose value was deleted. Add their keys, never the values. · When merge.service.ts is next touched · audit PAT-05
- **low** · The `patient_merged` case of the file rows (web-shell clinical/files/rows.tsx) can no longer be reached: a merged chart is followed. Remove it. · When the file rows are next touched · audit PAT-08
