// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_taken.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskTaken _$TaskTakenFromJson(Map<String, dynamic> json) => TaskTaken(
  at: DateTime.parse(json['at'] as String),
  memberId: json['memberId'] as String,
  name: json['name'] as String?,
);

Map<String, dynamic> _$TaskTakenToJson(TaskTaken instance) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'memberId': instance.memberId,
  'name': instance.name,
};
