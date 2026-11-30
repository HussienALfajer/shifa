// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'patient_appointment_row.dart';

part 'patient_appointments_history.g.dart';

@JsonSerializable()
class PatientAppointmentsHistory {
  const PatientAppointmentsHistory({
    required this.items,
    required this.page,
    required this.total,
  });

  factory PatientAppointmentsHistory.fromJson(Map<String, Object?> json) =>
      _$PatientAppointmentsHistoryFromJson(json);

  final List<PatientAppointmentRow> items;
  final int page;
  final int total;

  Map<String, Object?> toJson() => _$PatientAppointmentsHistoryToJson(this);
}
