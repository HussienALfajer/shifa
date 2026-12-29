// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_diagnosis_values.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothDiagnosisValues _$ToothDiagnosisValuesFromJson(
  Map<String, dynamic> json,
) => ToothDiagnosisValues(
  code: json['code'] as String?,
  kind: $enumDecode(_$ToothDiagnosisKindEnumMap, json['kind']),
  listVersion: json['listVersion'] as String?,
  text: json['text'] as String,
);

Map<String, dynamic> _$ToothDiagnosisValuesToJson(
  ToothDiagnosisValues instance,
) => <String, dynamic>{
  'code': instance.code,
  'kind': instance.kind,
  'listVersion': instance.listVersion,
  'text': instance.text,
};

const _$ToothDiagnosisKindEnumMap = {
  ToothDiagnosisKind.pulp: 'pulp',
  ToothDiagnosisKind.apical: 'apical',
  ToothDiagnosisKind.caries: 'caries',
  ToothDiagnosisKind.gum: 'gum',
};
