# Backlog: left by the two small scheduling fixes

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · The appointments list's «إضافية» counts the timed bookings only (list-view.tsx, `extra`), while a queue number booked over the capacity shows «إضافي» on its row. Count the queues' numbers too, as «مؤكدة» does. · **now** · scheduling-now-fixes
- **low** · A `RecordList` row with tools and a button: from 640 to 767 px they stay beside the name, which is narrow for a long one (three lines at 640), and at 390 px the button takes the icons' line in some rows and its own in others (record-list-row.tsx, `Trail`). Nothing is cut. One rule for the whole list needs a drawing. · When «مواعيد تحتاج نقلاً» or the RecordList sheet is next drawn · scheduling-now-fixes
