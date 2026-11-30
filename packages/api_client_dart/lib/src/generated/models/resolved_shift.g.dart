// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'resolved_shift.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ResolvedShift _$ResolvedShiftFromJson(Map<String, dynamic> json) =>
    ResolvedShift(
      capacity: (json['capacity'] as num?)?.toInt(),
      date: json['date'] as String,
      end: DateTime.parse(json['end'] as String),
      endTime: json['endTime'] as WallTime,
      mode: $enumDecode(_$ShiftModeEnumMap, json['mode']),
      source: $enumDecode(_$ResolvedShiftSourceEnumMap, json['source']),
      start: DateTime.parse(json['start'] as String),
      startTime: json['startTime'] as WallTime,
      stepMinutes: (json['stepMinutes'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ResolvedShiftToJson(ResolvedShift instance) =>
    <String, dynamic>{
      'capacity': instance.capacity,
      'date': instance.date,
      'end': instance.end.toIso8601String(),
      'endTime': instance.endTime,
      'mode': instance.mode,
      'source': instance.source,
      'start': instance.start.toIso8601String(),
      'startTime': instance.startTime,
      'stepMinutes': instance.stepMinutes,
    };

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};

const _$ResolvedShiftSourceEnumMap = {
  ResolvedShiftSource.week: 'week',
  ResolvedShiftSource.extra: 'extra',
};
