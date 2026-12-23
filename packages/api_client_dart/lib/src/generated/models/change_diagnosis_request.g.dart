// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_diagnosis_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeDiagnosisRequest _$ChangeDiagnosisRequestFromJson(
  Map<String, dynamic> json,
) => ChangeDiagnosisRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  certainty: $enumDecodeNullable(_$CertaintyEnumMap, json['certainty']),
  laterality: $enumDecodeNullable(_$LateralityEnumMap, json['laterality']),
  status: $enumDecodeNullable(_$DiagnosisStatusEnumMap, json['status']),
);

Map<String, dynamic> _$ChangeDiagnosisRequestToJson(
  ChangeDiagnosisRequest instance,
) => <String, dynamic>{
  'certainty': ?instance.certainty,
  'expectVersion': instance.expectVersion,
  'laterality': ?instance.laterality,
  'status': ?instance.status,
};

const _$CertaintyEnumMap = {
  Certainty.confirmed: 'confirmed',
  Certainty.provisional: 'provisional',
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
