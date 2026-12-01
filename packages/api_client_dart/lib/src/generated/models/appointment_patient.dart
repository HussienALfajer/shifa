// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'appointment_patient.g.dart';

@JsonSerializable()
class AppointmentPatient {
  const AppointmentPatient({
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.noShowCount,
  });

  factory AppointmentPatient.fromJson(Map<String, Object?> json) =>
      _$AppointmentPatientFromJson(json);

  final String displayName;
  final int fileNumber;
  final String id;
  final int noShowCount;

  Map<String, Object?> toJson() => _$AppointmentPatientToJson(this);
}
