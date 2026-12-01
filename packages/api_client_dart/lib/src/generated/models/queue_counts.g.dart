// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueCounts _$QueueCountsFromJson(Map<String, dynamic> json) => QueueCounts(
  done: (json['done'] as num).toInt(),
  noShow: (json['noShow'] as num).toInt(),
  waiting: (json['waiting'] as num).toInt(),
);

Map<String, dynamic> _$QueueCountsToJson(QueueCounts instance) =>
    <String, dynamic>{
      'done': instance.done,
      'noShow': instance.noShow,
      'waiting': instance.waiting,
    };
