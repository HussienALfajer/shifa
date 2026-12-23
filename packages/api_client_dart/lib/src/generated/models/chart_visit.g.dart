// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chart_visit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChartVisit _$ChartVisitFromJson(Map<String, dynamic> json) => ChartVisit(
  at: DateTime.parse(json['at'] as String),
  diagnosisCount: (json['diagnosisCount'] as num).toInt(),
  diagnosisLabel: json['diagnosisLabel'] as String?,
  doctorMemberId: json['doctorMemberId'] as String,
  doctorName: json['doctorName'] as String,
  fromFileNumber: (json['fromFileNumber'] as num?)?.toInt(),
  hasAddenda: json['hasAddenda'] as bool,
  state: $enumDecode(_$VisitStateEnumMap, json['state']),
  visitId: json['visitId'] as String,
  visitType: json['visitType'] as String,
);

Map<String, dynamic> _$ChartVisitToJson(ChartVisit instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'diagnosisCount': instance.diagnosisCount,
      'diagnosisLabel': instance.diagnosisLabel,
      'doctorMemberId': instance.doctorMemberId,
      'doctorName': instance.doctorName,
      'fromFileNumber': instance.fromFileNumber,
      'hasAddenda': instance.hasAddenda,
      'state': instance.state,
      'visitId': instance.visitId,
      'visitType': instance.visitType,
    };

const _$VisitStateEnumMap = {
  VisitState.draft: 'draft',
  VisitState.signed: 'signed',
};
