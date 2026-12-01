// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_shift.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarShift _$CalendarShiftFromJson(Map<String, dynamic> json) =>
    CalendarShift(
      capacity: (json['capacity'] as num?)?.toInt(),
      end: json['end'] as String,
      mode: $enumDecode(_$ShiftModeEnumMap, json['mode']),
      source: $enumDecode(_$CalendarShiftSourceEnumMap, json['source']),
      start: json['start'] as WallTime,
      stepMinutes: (json['stepMinutes'] as num?)?.toInt(),
    );

Map<String, dynamic> _$CalendarShiftToJson(CalendarShift instance) =>
    <String, dynamic>{
      'capacity': instance.capacity,
      'end': instance.end,
      'mode': instance.mode,
      'source': instance.source,
      'start': instance.start,
      'stepMinutes': instance.stepMinutes,
    };

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};

const _$CalendarShiftSourceEnumMap = {
  CalendarShiftSource.week: 'week',
  CalendarShiftSource.extra: 'extra',
};
