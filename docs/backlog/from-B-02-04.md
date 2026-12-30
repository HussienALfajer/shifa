# Backlog: from B-02-04 (the plan in the app, reception and booking, the server)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · «ردود جديدة من التطبيق» and the home page's count build every waiting plan anew at each poll (at most 200 rows are answered, all are counted); measured on a test clinic only. · Before a clinic has more than about 100 answers waiting, or with the load test of the pilot · B-02-04
- **low** · Reading a paper in the app has no limit of its own and writes an audit row each time (since A-11b): a script on a patient's own account could fill the clinic's log. The limit of the answers (`MemberLimit`) fits `one` and `file` of `papers.service.ts`. · Before the pilot · B-02-04, security review
- **low** · In the app, a treatment settled in an earlier offer may stand under the phase of a newer offer that was not sent, when that offer moved the phases. · With the screens of B-02-06, if it is seen · B-02-04
- **low** · A dentist who left keeps the plan: the owner can take it back from the app, but a new offer waits until another dentist takes the plan over. · With the screens of B-02-05, which should say so · B-02-04
