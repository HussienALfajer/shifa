// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'patient_app_kinds.dart';

part 'save_patient_app_request.g.dart';

@JsonSerializable()
class SavePatientAppRequest {
  const SavePatientAppRequest({
    required this.commandId,
    required this.expectVersion,
    required this.kinds,
    required this.nearDefault,
    required this.selfCheckIn,
  });

  factory SavePatientAppRequest.fromJson(Map<String, Object?> json) =>
      _$SavePatientAppRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final PatientAppKinds kinds;
  final int nearDefault;
  final bool selfCheckIn;

  Map<String, Object?> toJson() => _$SavePatientAppRequestToJson(this);
}
