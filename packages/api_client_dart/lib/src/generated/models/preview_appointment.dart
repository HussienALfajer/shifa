// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'preview_appointment_patient.dart';
import 'preview_appointment_type.dart';

part 'preview_appointment.g.dart';

@JsonSerializable()
class PreviewAppointment {
  const PreviewAppointment({
    required this.appointmentId,
    required this.number,
    required this.patient,
    required this.start,
    required this.type,
  });

  factory PreviewAppointment.fromJson(Map<String, Object?> json) =>
      _$PreviewAppointmentFromJson(json);

  final String appointmentId;
  @JsonKey(includeIfNull: true)
  final int? number;
  final PreviewAppointmentPatient patient;
  final DateTime start;
  final PreviewAppointmentType type;

  Map<String, Object?> toJson() => _$PreviewAppointmentToJson(this);
}
