// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_values_input.dart';

part 'correct_vitals_request.g.dart';

@JsonSerializable()
class CorrectVitalsRequest {
  const CorrectVitalsRequest({
    required this.commandId,
    required this.expectVersion,
    required this.takenAt,
    required this.values,
  });

  factory CorrectVitalsRequest.fromJson(Map<String, Object?> json) =>
      _$CorrectVitalsRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final DateTime takenAt;
  final VitalValuesInput values;

  Map<String, Object?> toJson() => _$CorrectVitalsRequestToJson(this);
}
