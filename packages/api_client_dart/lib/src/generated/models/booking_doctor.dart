// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'booking_doctor.g.dart';

@JsonSerializable()
class BookingDoctor {
  const BookingDoctor({
    required this.hasSchedule,
    required this.memberId,
    required this.name,
  });

  factory BookingDoctor.fromJson(Map<String, Object?> json) =>
      _$BookingDoctorFromJson(json);

  final bool hasSchedule;
  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$BookingDoctorToJson(this);
}
