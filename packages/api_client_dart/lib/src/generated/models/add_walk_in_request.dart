// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'create_patient_request.dart';

part 'add_walk_in_request.g.dart';

@JsonSerializable()
class AddWalkInRequest {
  const AddWalkInRequest({
    required this.branchId,
    required this.commandId,
    required this.deviceTime,
    required this.doctorMemberId,
    required this.typeId,
    this.deviceId,
    this.newPatient,
    this.patientId,
  });

  factory AddWalkInRequest.fromJson(Map<String, Object?> json) =>
      _$AddWalkInRequestFromJson(json);

  final String branchId;
  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  final String doctorMemberId;
  @JsonKey(includeIfNull: false)
  final CreatePatientRequest? newPatient;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  final String typeId;

  Map<String, Object?> toJson() => _$AddWalkInRequestToJson(this);
}
