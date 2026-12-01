// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_next_occurrence.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueNextOccurrence _$QueueNextOccurrenceFromJson(Map<String, dynamic> json) =>
    QueueNextOccurrence(
      bookedCount: (json['bookedCount'] as num).toInt(),
      end: DateTime.parse(json['end'] as String),
      mode: $enumDecode(_$ShiftModeEnumMap, json['mode']),
      start: DateTime.parse(json['start'] as String),
    );

Map<String, dynamic> _$QueueNextOccurrenceToJson(
  QueueNextOccurrence instance,
) => <String, dynamic>{
  'bookedCount': instance.bookedCount,
  'end': instance.end.toIso8601String(),
  'mode': instance.mode,
  'start': instance.start.toIso8601String(),
};

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};
