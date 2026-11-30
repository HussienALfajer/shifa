// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'preview_appointment_patient.g.dart';

@JsonSerializable()
class PreviewAppointmentPatient {
  const PreviewAppointmentPatient({required this.displayName});

  factory PreviewAppointmentPatient.fromJson(Map<String, Object?> json) =>
      _$PreviewAppointmentPatientFromJson(json);

  final String displayName;

  Map<String, Object?> toJson() => _$PreviewAppointmentPatientToJson(this);
}
