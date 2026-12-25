/// The clinics' clock: Syria keeps UTC+3 all year since 2022. An appointment is
/// shown in it wherever the phone is.
const clinicOffset = Duration(hours: 3);

/// [time] on the clinics' clock; only its fields are meant to be read.
DateTime clinicTime(DateTime time) => time.toUtc().add(clinicOffset);

/// The start, in UTC, of the clinics' day that [time] is in.
DateTime clinicDayStart(DateTime time) {
  final local = clinicTime(time);
  return DateTime.utc(
    local.year,
    local.month,
    local.day,
  ).subtract(clinicOffset);
}

/// The start, in UTC, of the clinics' day written [day], «2026-12-24».
DateTime clinicDayOf(String day) =>
    DateTime.parse('${day}T00:00:00Z').subtract(clinicOffset);

/// «2026-12-24»: how the server writes the clinics' day that [time] is in.
String clinicDayKey(DateTime time) =>
    clinicTime(time).toIso8601String().substring(0, 10);

/// «09:05», Western digits (OD-20).
String clockText(DateTime local) => '${_two(local.hour)}:${_two(local.minute)}';

/// «24/12».
String dayText(DateTime local) => '${local.day}/${local.month}';

/// «24/12/2026».
String dateText(DateTime local) => '${dayText(local)}/${local.year}';

String _two(int n) => n.toString().padLeft(2, '0');
