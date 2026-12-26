import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';

/// Which of [types] the doctor [at] has room for at [pick], by their ids.
Future<Set<String>> typesFitting(
  DoctorsRepository doctors,
  DoctorAt at,
  List<VisitType> types,
  Pick pick,
) async {
  final from = switch (pick.shift) {
    null => pick.at!,
    final shift => clinicDayOf(shift.date),
  };
  bool has(FreeDay day) =>
      day.times.contains(pick.at) ||
      day.numbers.any((queue) => queue.shift == pick.shift && !queue.full);
  final free = await Future.wait([
    for (final type in types)
      doctors.freeTime(at, typeId: type.id, from: from, days: 1),
  ]);
  return {
    for (final (i, one) in free.indexed)
      if (one.days.any(has)) types[i].id,
  };
}
