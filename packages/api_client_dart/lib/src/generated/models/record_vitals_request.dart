// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_values_input.dart';

part 'record_vitals_request.g.dart';

@JsonSerializable()
class RecordVitalsRequest {
  const RecordVitalsRequest({
    required this.commandId,
    required this.deviceTime,
    required this.patientId,
    required this.takenAt,
    required this.values,
    this.appointmentId,
    this.visitId,
  });

  factory RecordVitalsRequest.fromJson(Map<String, Object?> json) =>
      _$RecordVitalsRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? appointmentId;
  final String commandId;
  final DateTime deviceTime;
  final String patientId;
  final DateTime takenAt;
  final VitalValuesInput values;
  @JsonKey(includeIfNull: false)
  final String? visitId;

  Map<String, Object?> toJson() => _$RecordVitalsRequestToJson(this);
}
