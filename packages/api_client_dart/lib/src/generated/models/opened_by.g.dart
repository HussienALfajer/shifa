// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'opened_by.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenedBy _$OpenedByFromJson(Map<String, dynamic> json) => OpenedBy(
  name: json['name'] as String,
  since: DateTime.parse(json['since'] as String),
);

Map<String, dynamic> _$OpenedByToJson(OpenedBy instance) => <String, dynamic>{
  'name': instance.name,
  'since': instance.since.toIso8601String(),
};
