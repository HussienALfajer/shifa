// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_diagnosis_values.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothDiagnosisValues _$ToothDiagnosisValuesFromJson(
  Map<String, dynamic> json,
) => ToothDiagnosisValues(
  kind: $enumDecode(_$ToothDiagnosisKindEnumMap, json['kind']),
  text: json['text'] as String,
);

Map<String, dynamic> _$ToothDiagnosisValuesToJson(
  ToothDiagnosisValues instance,
) => <String, dynamic>{'kind': instance.kind, 'text': instance.text};

const _$ToothDiagnosisKindEnumMap = {
  ToothDiagnosisKind.pulp: 'pulp',
  ToothDiagnosisKind.apical: 'apical',
  ToothDiagnosisKind.caries: 'caries',
  ToothDiagnosisKind.gum: 'gum',
};
