// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_card.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueCard _$QueueCardFromJson(Map<String, dynamic> json) => QueueCard(
  autoNoShowAt: DateTime.parse(json['autoNoShowAt'] as String),
  counts: QueueCounts.fromJson(json['counts'] as Map<String, dynamic>),
  delay: json['delay'] == null
      ? null
      : QueueDelay.fromJson(json['delay'] as Map<String, dynamic>),
  doctor: QueueDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  exits: (json['exits'] as List<dynamic>)
      .map((e) => QueueEntry.fromJson(e as Map<String, dynamic>))
      .toList(),
  inRoom: json['inRoom'] == null
      ? null
      : QueueEntry.fromJson(json['inRoom'] as Map<String, dynamic>),
  lastCall: json['lastCall'] == null
      ? null
      : QueueLastCall.fromJson(json['lastCall'] as Map<String, dynamic>),
  nextOccurrence: json['nextOccurrence'] == null
      ? null
      : QueueNextOccurrence.fromJson(
          json['nextOccurrence'] as Map<String, dynamic>,
        ),
  notArrived: (json['notArrived'] as List<dynamic>)
      .map((e) => QueueEntry.fromJson(e as Map<String, dynamic>))
      .toList(),
  notArrivedCount: (json['notArrivedCount'] as num).toInt(),
  occurrence: QueueOccurrenceInfo.fromJson(
    json['occurrence'] as Map<String, dynamic>,
  ),
  queueId: json['queueId'] as String,
  room: json['room'] == null
      ? null
      : QueueRoom.fromJson(json['room'] as Map<String, dynamic>),
  state: $enumDecode(_$QueueCardStateEnumMap, json['state']),
  version: (json['version'] as num).toInt(),
  waiting: (json['waiting'] as List<dynamic>)
      .map((e) => QueueEntry.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$QueueCardToJson(QueueCard instance) => <String, dynamic>{
  'autoNoShowAt': instance.autoNoShowAt.toIso8601String(),
  'counts': instance.counts,
  'delay': instance.delay,
  'doctor': instance.doctor,
  'exits': instance.exits,
  'inRoom': instance.inRoom,
  'lastCall': instance.lastCall,
  'nextOccurrence': instance.nextOccurrence,
  'notArrived': instance.notArrived,
  'notArrivedCount': instance.notArrivedCount,
  'occurrence': instance.occurrence,
  'queueId': instance.queueId,
  'room': instance.room,
  'state': instance.state,
  'version': instance.version,
  'waiting': instance.waiting,
};

const _$QueueCardStateEnumMap = {
  QueueCardState.before: 'before',
  QueueCardState.live: 'live',
  QueueCardState.ended: 'ended',
};
