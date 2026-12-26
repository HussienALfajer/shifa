// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeQueue _$HomeQueueFromJson(Map<String, dynamic> json) => HomeQueue(
  avgWaitMinutes: (json['avgWaitMinutes'] as num?)?.toInt(),
  done: (json['done'] as num).toInt(),
  inRoom: (json['inRoom'] as num).toInt(),
  nextAt: json['nextAt'] == null
      ? null
      : DateTime.parse(json['nextAt'] as String),
  noShow: (json['noShow'] as num?)?.toInt(),
  toCome: (json['toCome'] as num).toInt(),
  waiting: (json['waiting'] as num).toInt(),
  working: json['working'] as bool,
);

Map<String, dynamic> _$HomeQueueToJson(HomeQueue instance) => <String, dynamic>{
  'avgWaitMinutes': instance.avgWaitMinutes,
  'done': instance.done,
  'inRoom': instance.inRoom,
  'nextAt': instance.nextAt?.toIso8601String(),
  'noShow': instance.noShow,
  'toCome': instance.toCome,
  'waiting': instance.waiting,
  'working': instance.working,
};
