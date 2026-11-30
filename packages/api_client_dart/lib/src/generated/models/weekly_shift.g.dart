// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'weekly_shift.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WeeklyShift _$WeeklyShiftFromJson(Map<String, dynamic> json) => WeeklyShift(
  capacity: (json['capacity'] as num?)?.toInt(),
  end: json['end'] as WallTime,
  mode: $enumDecode(_$ShiftModeEnumMap, json['mode']),
  start: json['start'] as WallTime,
  weekday: (json['weekday'] as num).toInt(),
);

Map<String, dynamic> _$WeeklyShiftToJson(WeeklyShift instance) =>
    <String, dynamic>{
      'capacity': instance.capacity,
      'end': instance.end,
      'mode': instance.mode,
      'start': instance.start,
      'weekday': instance.weekday,
    };

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};
