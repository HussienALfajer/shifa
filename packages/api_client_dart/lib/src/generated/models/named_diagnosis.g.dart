// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'named_diagnosis.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NamedDiagnosis _$NamedDiagnosisFromJson(Map<String, dynamic> json) =>
    NamedDiagnosis(
      kind: $enumDecode(_$DiagnosisKindEnumMap, json['kind']),
      list: json['list'] == null
          ? null
          : DiagnosisListItem.fromJson(json['list'] as Map<String, dynamic>),
      text: json['text'] as String?,
    );

Map<String, dynamic> _$NamedDiagnosisToJson(NamedDiagnosis instance) =>
    <String, dynamic>{
      'kind': instance.kind,
      'list': instance.list,
      'text': instance.text,
    };

const _$DiagnosisKindEnumMap = {
  DiagnosisKind.list: 'list',
  DiagnosisKind.freeText: 'free_text',
};
