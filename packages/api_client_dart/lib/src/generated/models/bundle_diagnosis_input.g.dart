// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_diagnosis_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundleDiagnosisInput _$BundleDiagnosisInputFromJson(
  Map<String, dynamic> json,
) => BundleDiagnosisInput(
  certainty: $enumDecode(_$CertaintyEnumMap, json['certainty']),
  code: json['code'] as String?,
  kind: $enumDecode(_$DiagnosisKindEnumMap, json['kind']),
  laterality: $enumDecodeNullable(_$LateralityEnumMap, json['laterality']),
  listVersion: json['listVersion'] as String?,
  text: json['text'] as String?,
);

Map<String, dynamic> _$BundleDiagnosisInputToJson(
  BundleDiagnosisInput instance,
) => <String, dynamic>{
  'certainty': instance.certainty,
  'code': instance.code,
  'kind': instance.kind,
  'laterality': instance.laterality,
  'listVersion': instance.listVersion,
  'text': instance.text,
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
