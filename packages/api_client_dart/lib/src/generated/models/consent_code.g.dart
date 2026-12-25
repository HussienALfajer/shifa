// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_code.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentCode _$ConsentCodeFromJson(Map<String, dynamic> json) => ConsentCode(
  code: json['code'] as String,
  expiresAt: DateTime.parse(json['expiresAt'] as String),
);

Map<String, dynamic> _$ConsentCodeToJson(ConsentCode instance) =>
    <String, dynamic>{
      'code': instance.code,
      'expiresAt': instance.expiresAt.toIso8601String(),
    };
