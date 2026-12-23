// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_diagnosis_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddDiagnosisRequest _$AddDiagnosisRequestFromJson(Map<String, dynamic> json) =>
    AddDiagnosisRequest(
      certainty: $enumDecode(_$CertaintyEnumMap, json['certainty']),
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      kind: $enumDecode(_$DiagnosisKindEnumMap, json['kind']),
      laterality: $enumDecodeNullable(_$LateralityEnumMap, json['laterality']),
      code: json['code'] as String?,
      listVersion: json['listVersion'] as String?,
      text: json['text'] as String?,
    );

Map<String, dynamic> _$AddDiagnosisRequestToJson(
  AddDiagnosisRequest instance,
) => <String, dynamic>{
  'certainty': instance.certainty,
  'code': ?instance.code,
  'commandId': instance.commandId,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'kind': instance.kind,
  'laterality': instance.laterality,
  'listVersion': ?instance.listVersion,
  'text': ?instance.text,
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
