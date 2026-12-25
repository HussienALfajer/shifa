// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_holder.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskHolder _$TaskHolderFromJson(Map<String, dynamic> json) => TaskHolder(
  at: DateTime.parse(json['at'] as String),
  memberId: json['memberId'] as String,
  name: json['name'] as String?,
);

Map<String, dynamic> _$TaskHolderToJson(TaskHolder instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'memberId': instance.memberId,
      'name': instance.name,
    };
