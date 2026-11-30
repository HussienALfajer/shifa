// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'scheduling_archive_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SchedulingArchiveRequest _$SchedulingArchiveRequestFromJson(
  Map<String, dynamic> json,
) => SchedulingArchiveRequest(
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
);

Map<String, dynamic> _$SchedulingArchiveRequestToJson(
  SchedulingArchiveRequest instance,
) => <String, dynamic>{
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
};
