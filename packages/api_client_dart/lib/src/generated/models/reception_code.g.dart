// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reception_code.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceptionCode _$ReceptionCodeFromJson(Map<String, dynamic> json) =>
    ReceptionCode(
      code: json['code'] as String,
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      qr: json['qr'] as String,
    );

Map<String, dynamic> _$ReceptionCodeToJson(ReceptionCode instance) =>
    <String, dynamic>{
      'code': instance.code,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'qr': instance.qr,
    };
