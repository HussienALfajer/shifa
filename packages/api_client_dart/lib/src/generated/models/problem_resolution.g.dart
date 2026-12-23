// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'problem_resolution.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ProblemResolution _$ProblemResolutionFromJson(Map<String, dynamic> json) =>
    ProblemResolution(
      byName: json['byName'] as String?,
      note: json['note'] as String?,
      onValue: DateTime.parse(json['on'] as String),
    );

Map<String, dynamic> _$ProblemResolutionToJson(ProblemResolution instance) =>
    <String, dynamic>{
      'byName': instance.byName,
      'note': instance.note,
      'on': instance.onValue.toIso8601String(),
    };
