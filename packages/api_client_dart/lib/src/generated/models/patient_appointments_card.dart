// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'last_type_id_by_doctor.dart';
import 'patient_appointment_row.dart';
import 'patient_appointments_allowed.dart';
import 'patient_last_past.dart';

part 'patient_appointments_card.g.dart';

@JsonSerializable()
class PatientAppointmentsCard {
  const PatientAppointmentsCard({
    required this.allowed,
    required this.cancelledCount,
    required this.lastPast,
    required this.lastTypeIdByDoctor,
    required this.noShowCount,
    required this.pastCount,
    required this.upcoming,
  });

  factory PatientAppointmentsCard.fromJson(Map<String, Object?> json) =>
      _$PatientAppointmentsCardFromJson(json);

  final PatientAppointmentsAllowed allowed;
  final int cancelledCount;
  @JsonKey(includeIfNull: true)
  final PatientLastPast? lastPast;
  final LastTypeIdByDoctor lastTypeIdByDoctor;
  final int noShowCount;
  final int pastCount;
  final List<PatientAppointmentRow> upcoming;

  Map<String, Object?> toJson() => _$PatientAppointmentsCardToJson(this);
}
