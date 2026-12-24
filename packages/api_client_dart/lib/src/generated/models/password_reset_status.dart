// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'password_reset_result.dart';
import 'phone_proof_state.dart';

part 'password_reset_status.g.dart';

@JsonSerializable()
class PasswordResetStatus {
  const PasswordResetStatus({
    required this.expiresAt,
    required this.result,
    required this.state,
  });

  factory PasswordResetStatus.fromJson(Map<String, Object?> json) =>
      _$PasswordResetStatusFromJson(json);

  final DateTime expiresAt;
  @JsonKey(includeIfNull: true)
  final PasswordResetResult? result;
  final PhoneProofState state;

  Map<String, Object?> toJson() => _$PasswordResetStatusToJson(this);
}
