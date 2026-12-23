// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'doctor_phrase.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DoctorPhrase _$DoctorPhraseFromJson(Map<String, dynamic> json) => DoctorPhrase(
  id: json['id'] as String,
  label: json['label'] as String?,
  lastUsedAt: json['lastUsedAt'] == null
      ? null
      : DateTime.parse(json['lastUsedAt'] as String),
  linkId: json['linkId'] as String,
  position: (json['position'] as num).toInt(),
  text: json['text'] as String,
  useCount: (json['useCount'] as num).toInt(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$DoctorPhraseToJson(DoctorPhrase instance) =>
    <String, dynamic>{
      'id': instance.id,
      'label': instance.label,
      'lastUsedAt': instance.lastUsedAt?.toIso8601String(),
      'linkId': instance.linkId,
      'position': instance.position,
      'text': instance.text,
      'useCount': instance.useCount,
      'version': instance.version,
    };
