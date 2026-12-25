// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskCounts _$TaskCountsFromJson(Map<String, dynamic> json) => TaskCounts(
  all: (json['all'] as num).toInt(),
  call: (json['call'] as num).toInt(),
  noReply: (json['no_reply'] as num).toInt(),
  whatsapp: (json['whatsapp'] as num).toInt(),
);

Map<String, dynamic> _$TaskCountsToJson(TaskCounts instance) =>
    <String, dynamic>{
      'all': instance.all,
      'call': instance.call,
      'no_reply': instance.noReply,
      'whatsapp': instance.whatsapp,
    };
