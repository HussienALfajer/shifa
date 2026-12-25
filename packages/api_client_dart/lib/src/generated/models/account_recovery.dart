// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'account_recovery.g.dart';

@JsonSerializable()
class AccountRecovery {
  const AccountRecovery({
    required this.code,
    required this.expiresAt,
    required this.id,
    required this.qr,
  });

  factory AccountRecovery.fromJson(Map<String, Object?> json) =>
      _$AccountRecoveryFromJson(json);

  final String code;
  final DateTime expiresAt;
  final String id;
  final String qr;

  Map<String, Object?> toJson() => _$AccountRecoveryToJson(this);
}
