// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'problem_diagnosis.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ProblemDiagnosis _$ProblemDiagnosisFromJson(Map<String, dynamic> json) =>
    ProblemDiagnosis(
      certainty: $enumDecode(_$CertaintyEnumMap, json['certainty']),
      kind: $enumDecode(_$DiagnosisKindEnumMap, json['kind']),
      laterality: $enumDecodeNullable(_$LateralityEnumMap, json['laterality']),
      list: json['list'] == null
          ? null
          : DiagnosisListItem.fromJson(json['list'] as Map<String, dynamic>),
      text: json['text'] as String?,
    );

Map<String, dynamic> _$ProblemDiagnosisToJson(ProblemDiagnosis instance) =>
    <String, dynamic>{
      'certainty': instance.certainty,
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
