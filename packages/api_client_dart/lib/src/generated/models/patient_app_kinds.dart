// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'patient_app_kinds.g.dart';

@JsonSerializable()
class PatientAppKinds {
  const PatientAppKinds({
    required this.medicalReport,
    required this.prescription,
    required this.referral,
    required this.sickLeave,
  });

  factory PatientAppKinds.fromJson(Map<String, Object?> json) =>
      _$PatientAppKindsFromJson(json);

  final bool medicalReport;
  final bool prescription;
  final bool referral;
  final bool sickLeave;

  Map<String, Object?> toJson() => _$PatientAppKindsToJson(this);
}
