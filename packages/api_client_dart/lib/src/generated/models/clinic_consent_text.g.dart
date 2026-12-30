// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_consent_text.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicConsentText _$ClinicConsentTextFromJson(Map<String, dynamic> json) =>
    ClinicConsentText(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      current: json['current'] as bool,
      parts: ConsentParts.fromJson(json['parts'] as Map<String, dynamic>),
      signedCount: (json['signedCount'] as num).toInt(),
      statement: json['statement'] as String,
      title: json['title'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$ClinicConsentTextToJson(ClinicConsentText instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'current': instance.current,
      'parts': instance.parts,
      'signedCount': instance.signedCount,
      'statement': instance.statement,
      'title': instance.title,
      'version': instance.version,
    };
