// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'patient_last_past.g.dart';

@JsonSerializable()
class PatientLastPast {
  const PatientLastPast({required this.doctorName, required this.start});

  factory PatientLastPast.fromJson(Map<String, Object?> json) =>
      _$PatientLastPastFromJson(json);

  final String doctorName;
  final DateTime start;

  Map<String, Object?> toJson() => _$PatientLastPastToJson(this);
}
