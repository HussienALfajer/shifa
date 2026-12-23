// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Diagnosis _$DiagnosisFromJson(Map<String, dynamic> json) => Diagnosis(
  certainty: $enumDecode(_$CertaintyEnumMap, json['certainty']),
  id: json['id'] as String,
  kind: $enumDecode(_$DiagnosisKindEnumMap, json['kind']),
  laterality: $enumDecodeNullable(_$LateralityEnumMap, json['laterality']),
  list: json['list'] == null
      ? null
      : DiagnosisListItem.fromJson(json['list'] as Map<String, dynamic>),
  status: $enumDecode(_$DiagnosisStatusEnumMap, json['status']),
  text: json['text'] as String?,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$DiagnosisToJson(Diagnosis instance) => <String, dynamic>{
  'certainty': instance.certainty,
  'id': instance.id,
  'kind': instance.kind,
  'laterality': instance.laterality,
  'list': instance.list,
  'status': instance.status,
  'text': instance.text,
  'version': instance.version,
};

const _$CertaintyEnumMap = {
  Certainty.confirmed: 'confirmed',
  Certainty.provisional: 'provisional',
};

const _$DiagnosisKindEnumMap = {
  DiagnosisKind.list: 'list',
  DiagnosisKind.freeText: 'free_text',
};

const _$LateralityEnumMap = {
  Laterality.right: 'right',
  Laterality.left: 'left',
  Laterality.both: 'both',
};

const _$DiagnosisStatusEnumMap = {
  DiagnosisStatus.active: 'active',
  DiagnosisStatus.resolved: 'resolved',
};
