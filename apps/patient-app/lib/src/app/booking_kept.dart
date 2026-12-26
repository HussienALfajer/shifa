import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What the phone keeps of a booking that waits for the sign-in. Nothing of
/// a person.
@immutable
class KeptBooking {
  /// Of [pick] with the doctor [at].
  const new({
    required this.at,
    required this.typeId,
    required this.pick,
    required this.holdId,
  });

  /// As [toJson] wrote it; throws on anything else.
  factory fromJson(Json json) {
    DateTime? time(String name) => switch (json[name]) {
      final String at => DateTime.parse(at),
      _ => null,
    };
    final date = json['date'] as String?;
    return KeptBooking(
      at: (
        address: json['address']! as String,
        slug: json['slug']! as String,
        branch: json['branch'] as String?,
      ),
      typeId: json['typeId'] as String?,
      pick: date == null
          ? Pick.time(time('at')!)
          : Pick.number(
              QueueShift(date, json['shiftId']! as String),
              number: json['number'] as int?,
              expectedAt: time('expectedAt'),
            ),
      holdId: json['holdId']! as String,
    );
  }

  /// The doctor.
  final DoctorAt at;

  /// The kind of visit.
  final String? typeId;

  /// The time or number.
  final Pick pick;

  /// What is held.
  final String holdId;

  /// For the store.
  Json toJson() => {
    'address': at.address,
    'slug': at.slug,
    'branch': at.branch,
    'typeId': typeId,
    'at': pick.at?.toIso8601String(),
    'date': pick.shift?.date,
    'shiftId': pick.shift?.shiftId,
    'number': pick.number,
    'expectedAt': pick.expectedAt?.toIso8601String(),
    'holdId': holdId,
  };
}
