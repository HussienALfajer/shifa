// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'proof_way.dart';
import 'sign_in_device.dart';

part 'patient_sign_in_request.g.dart';

@JsonSerializable()
class PatientSignInRequest {
  const PatientSignInRequest({
    required this.phone,
    required this.privacyVersion,
    this.client,
    this.device,
    this.holdId,
    this.way,
  });

  factory PatientSignInRequest.fromJson(Map<String, Object?> json) =>
      _$PatientSignInRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? client;
  @JsonKey(includeIfNull: false)
  final SignInDevice? device;
  @JsonKey(includeIfNull: false)
  final String? holdId;
  final String phone;
  final int privacyVersion;
  @JsonKey(includeIfNull: false)
  final ProofWay? way;

  Map<String, Object?> toJson() => _$PatientSignInRequestToJson(this);
}
