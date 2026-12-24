// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'medical_specialty.dart';

part 'approve_verification_request.g.dart';

@JsonSerializable()
class ApproveVerificationRequest {
  const ApproveVerificationRequest({
    required this.commandId,
    required this.expectVersion,
    required this.specialty,
  });

  factory ApproveVerificationRequest.fromJson(Map<String, Object?> json) =>
      _$ApproveVerificationRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final MedicalSpecialty specialty;

  Map<String, Object?> toJson() => _$ApproveVerificationRequestToJson(this);
}
