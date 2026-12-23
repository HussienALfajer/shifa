// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_brief.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitBrief _$VisitBriefFromJson(Map<String, dynamic> json) => VisitBrief(
  chiefComplaint: json['chiefComplaint'] as String,
  diagnoses: (json['diagnoses'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  visitId: json['visitId'] as String,
  vitals: json['vitals'] == null
      ? null
      : VitalsSet.fromJson(json['vitals'] as Map<String, dynamic>),
);

Map<String, dynamic> _$VisitBriefToJson(VisitBrief instance) =>
    <String, dynamic>{
      'chiefComplaint': instance.chiefComplaint,
      'diagnoses': instance.diagnoses,
      'visitId': instance.visitId,
      'vitals': instance.vitals,
    };
