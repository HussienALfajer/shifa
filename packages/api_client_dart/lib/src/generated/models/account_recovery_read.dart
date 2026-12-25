// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'account_recovery_state.dart';

part 'account_recovery_read.g.dart';

@JsonSerializable()
class AccountRecoveryRead {
  const AccountRecoveryRead({
    required this.expiresAt,
    required this.opensAt,
    required this.state,
    required this.token,
  });

  factory AccountRecoveryRead.fromJson(Map<String, Object?> json) =>
      _$AccountRecoveryReadFromJson(json);

  final DateTime expiresAt;
  @JsonKey(includeIfNull: true)
  final DateTime? opensAt;
  final AccountRecoveryState state;
  @JsonKey(includeIfNull: true)
  final String? token;

  Map<String, Object?> toJson() => _$AccountRecoveryReadToJson(this);
}
