// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_enabling.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListEnabling _$ClinicalListEnablingFromJson(
  Map<String, dynamic> json,
) => ClinicalListEnabling(
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String,
  reason: json['reason'] as String,
);

Map<String, dynamic> _$ClinicalListEnablingToJson(
  ClinicalListEnabling instance,
) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'byName': instance.byName,
  'reason': instance.reason,
};
