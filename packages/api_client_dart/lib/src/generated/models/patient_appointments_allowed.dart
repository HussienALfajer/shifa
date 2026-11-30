// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'patient_appointments_allowed.g.dart';

@JsonSerializable()
class PatientAppointmentsAllowed {
  const PatientAppointmentsAllowed({required this.book});

  factory PatientAppointmentsAllowed.fromJson(Map<String, Object?> json) =>
      _$PatientAppointmentsAllowedFromJson(json);

  final bool book;

  Map<String, Object?> toJson() => _$PatientAppointmentsAllowedToJson(this);
}
