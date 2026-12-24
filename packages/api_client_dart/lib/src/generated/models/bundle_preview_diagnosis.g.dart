// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_preview_diagnosis.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundlePreviewDiagnosis _$BundlePreviewDiagnosisFromJson(
  Map<String, dynamic> json,
) => BundlePreviewDiagnosis(
  already: json['already'] as bool,
  certainty: $enumDecode(_$CertaintyEnumMap, json['certainty']),
  id: json['id'] as String,
  kind: $enumDecode(_$DiagnosisKindEnumMap, json['kind']),
  laterality: $enumDecodeNullable(_$LateralityEnumMap, json['laterality']),
  list: json['list'] == null
      ? null
      : DiagnosisListItem.fromJson(json['list'] as Map<String, dynamic>),
  text: json['text'] as String?,
);

Map<String, dynamic> _$BundlePreviewDiagnosisToJson(
  BundlePreviewDiagnosis instance,
) => <String, dynamic>{
  'already': instance.already,
  'certainty': instance.certainty,
  'id': instance.id,
  'kind': instance.kind,
  'laterality': instance.laterality,
  'list': instance.list,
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
