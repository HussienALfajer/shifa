// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_occurrence_info.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueOccurrenceInfo _$QueueOccurrenceInfoFromJson(Map<String, dynamic> json) =>
    QueueOccurrenceInfo(
      capacity: (json['capacity'] as num?)?.toInt(),
      date: json['date'] as String,
      end: DateTime.parse(json['end'] as String),
      mode: $enumDecode(_$ShiftModeEnumMap, json['mode']),
      start: DateTime.parse(json['start'] as String),
      taken: (json['taken'] as num).toInt(),
    );

Map<String, dynamic> _$QueueOccurrenceInfoToJson(
  QueueOccurrenceInfo instance,
) => <String, dynamic>{
  'capacity': instance.capacity,
  'date': instance.date,
  'end': instance.end.toIso8601String(),
  'mode': instance.mode,
  'start': instance.start.toIso8601String(),
  'taken': instance.taken,
};

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};
