# Backlog: reports, statements and export

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · The full export's archive password is checked for length and signs only, so «111111111111» protects a clinic's whole record. Refuse easy ones (few distinct characters, or the existing `common-passwords.json`) in the contract and dialog. · **now** · A-12-04
- **medium** · The yearly revenue report takes about 1.55 s idle on 4 cores against a 2 s target, and a second-year clinic reads about twice the documents (not measured). Measure on the clinic's real server; above 2 s, keep daily totals. · When the pilot server exists, before launch · A-12-02
- **medium** · owner question · A patient's request for their data (data handling §4) can be met only by exporting the whole clinic: «تصدير ملف المريض» (a PDF and the files) is not drawn or built. · When a clinic or a patient first asks for one file · A-12 spec
- **medium** · The notice that the whole clinic was exported stands on the home page only; owners do not get it in the inbox. Add it to NoticeKind. · When staff notices are next touched · A-12-06
- **low** · owner question · An invoice issued offline counts in reports on its upload day but its receipt on the day it was taken, so the two can fall in different months. · If a clinic notices a month that does not match · A-12-02
- **low** · Only the first download link of each full-export part writes a `clinic.export_downloaded` audit row; a second download by the starter within 72 hours leaves none (approved so). · When a clinic audit viewer is built, or the export is next touched · A-12-04
- **low** · An Excel report of 50,000 rows holds the API's thread for about 2 s. Move the writer to a worker thread and add a daily limit per member. · If clinics export files of tens of thousands of rows · A-12-03
- **low** · Approving statements, the payout preview, paying and reversing have no per-member rate limit; report reads have one (`MemberLimit`). · When statements or payouts are next touched · A-12-03
- **low** · owner question · A support session does not see payouts on doctors' statements, but sees their total in the cash sessions, the Z report and the fractions of «التقريب». · When support access to money is next decided · A-12-03
- **low** · owner question · An accountant of one branch reads and pays the statements of the whole clinic, because a statement is one for the clinic (spec A-12 criterion 16). · When a clinic has accountants limited to a branch · A-12-03
- **low** · Report details drawn but not in the API: the previous period as a column, equivalents by currency, expenses without a photo, paid installments as a filter, deleting one's own file early, a drawer difference awaiting approval. · When a pilot clinic asks for one of them · A-12-05
- **low** · An accountant without patients.manage can filter a report only by doctors named in reports already read. Add a route of doctors' names under reports.view. · When the reports API is next touched · A-12-05
- **low** · When the PDF service is off, a report printed from the browser leaves no audit row; audit the refused request (pdf_unavailable) with its ids. · When report files are next touched · A-12-05
- **low** · An appointment opened from a report's rows finds its branch by name; an archived or renamed branch falls back to the session's branch. Put the branch id in the row's link. · When the report rows contract is next changed · A-12-05
- **low** · owner question · A long download of the clinic's export stops when the session ends for inactivity: reading a part is not activity. Owner: may a running download hold the session? · When a clinic's export takes longer than its idle limit · A-12-06
- **low** · The owner of a suspended clinic who may not read clinical notes cannot add the clinical record to the export, because «الفريق» is closed; Shifa must change the right for them. · When a suspended owner first asks · A-12-06
- **low** · «كشوفي» does not tell a doctor that a month waits for the owner's approval, nor the date of the last payment. · When /commissions/mine is next changed · A-12-06
