// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_recovery.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountRecovery _$AccountRecoveryFromJson(Map<String, dynamic> json) =>
    AccountRecovery(
      code: json['code'] as String,
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      id: json['id'] as String,
      qr: json['qr'] as String,
    );

Map<String, dynamic> _$AccountRecoveryToJson(AccountRecovery instance) =>
    <String, dynamic>{
      'code': instance.code,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'id': instance.id,
      'qr': instance.qr,
    };
