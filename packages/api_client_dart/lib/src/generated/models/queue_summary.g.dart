// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueSummary _$QueueSummaryFromJson(Map<String, dynamic> json) => QueueSummary(
  avgWaitMinutes: (json['avgWaitMinutes'] as num?)?.toInt(),
  done: (json['done'] as num).toInt(),
  inRoom: (json['inRoom'] as num).toInt(),
  noShow: (json['noShow'] as num).toInt(),
  waiting: (json['waiting'] as num).toInt(),
);

Map<String, dynamic> _$QueueSummaryToJson(QueueSummary instance) =>
    <String, dynamic>{
      'avgWaitMinutes': instance.avgWaitMinutes,
      'done': instance.done,
      'inRoom': instance.inRoom,
      'noShow': instance.noShow,
      'waiting': instance.waiting,
    };
