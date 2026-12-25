// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_card.dart';
import 'appointment_end_reason.dart';

part 'patient_appointment_row.g.dart';

@JsonSerializable()
class PatientAppointmentRow {
  const PatientAppointmentRow({
    required this.appointment,
    required this.branchName,
    required this.cancelReason,
    required this.doctorName,
    required this.past,
    required this.readOnly,
    required this.restricted,
    required this.start,
  });

  factory PatientAppointmentRow.fromJson(Map<String, Object?> json) =>
      _$PatientAppointmentRowFromJson(json);

  @JsonKey(includeIfNull: true)
  final AppointmentCard? appointment;
  @JsonKey(includeIfNull: true)
  final String? branchName;
  @JsonKey(includeIfNull: true)
  final AppointmentEndReason? cancelReason;
  final String doctorName;
  final bool past;
  final bool readOnly;
  final bool restricted;
  final DateTime start;

  Map<String, Object?> toJson() => _$PatientAppointmentRowToJson(this);
}
