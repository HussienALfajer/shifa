// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';
import 'public_day.dart';

part 'submit_verification_request.g.dart';

@JsonSerializable()
class SubmitVerificationRequest {
  const SubmitVerificationRequest({
    required this.commandId,
    required this.expectVersion,
    required this.licenceEndsOn,
    required this.licenceNumber,
    required this.name,
    required this.specialty,
  });

  factory SubmitVerificationRequest.fromJson(Map<String, Object?> json) =>
      _$SubmitVerificationRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: true)
  final PublicDay? licenceEndsOn;
  final String licenceNumber;
  final String name;
  final MedicalSpecialty specialty;

  Map<String, Object?> toJson() => _$SubmitVerificationRequestToJson(this);
}
