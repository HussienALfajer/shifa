// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'problem.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Problem _$ProblemFromJson(Map<String, dynamic> json) => Problem(
  diagnosis: ProblemDiagnosis.fromJson(
    json['diagnosis'] as Map<String, dynamic>,
  ),
  fromVisitId: json['fromVisitId'] as String,
  id: json['id'] as String,
  resolved: json['resolved'] == null
      ? null
      : ProblemResolution.fromJson(json['resolved'] as Map<String, dynamic>),
  since: DateTime.parse(json['since'] as String),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$ProblemToJson(Problem instance) => <String, dynamic>{
  'diagnosis': instance.diagnosis,
  'fromVisitId': instance.fromVisitId,
  'id': instance.id,
  'resolved': instance.resolved,
  'since': instance.since.toIso8601String(),
  'version': instance.version,
};
