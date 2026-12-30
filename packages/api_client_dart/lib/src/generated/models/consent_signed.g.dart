// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_signed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentSigned _$ConsentSignedFromJson(Map<String, dynamic> json) =>
    ConsentSigned(
      number: json['number'] as DocumentNumber,
      signedAt: DateTime.parse(json['signedAt'] as String),
    );

Map<String, dynamic> _$ConsentSignedToJson(ConsentSigned instance) =>
    <String, dynamic>{
      'number': instance.number,
      'signedAt': instance.signedAt.toIso8601String(),
    };
