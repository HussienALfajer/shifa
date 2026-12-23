// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'resolve_problem_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ResolveProblemRequest _$ResolveProblemRequestFromJson(
  Map<String, dynamic> json,
) => ResolveProblemRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  onValue: json['on'] as String,
  note: json['note'] as String?,
);

Map<String, dynamic> _$ResolveProblemRequestToJson(
  ResolveProblemRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'note': ?instance.note,
  'on': instance.onValue,
};
