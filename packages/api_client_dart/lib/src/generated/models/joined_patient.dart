// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_card.dart';

part 'joined_patient.g.dart';

@JsonSerializable()
class JoinedPatient {
  const JoinedPatient({required this.appointments, required this.patientId});

  factory JoinedPatient.fromJson(Map<String, Object?> json) =>
      _$JoinedPatientFromJson(json);

  final List<AppointmentCard> appointments;
  final String patientId;

  Map<String, Object?> toJson() => _$JoinedPatientToJson(this);
}
