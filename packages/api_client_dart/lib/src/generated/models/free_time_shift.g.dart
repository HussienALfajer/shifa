// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'free_time_shift.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FreeTimeShift _$FreeTimeShiftFromJson(Map<String, dynamic> json) =>
    FreeTimeShift(
      end: json['end'] as WallTime,
      mode: $enumDecode(_$ShiftModeEnumMap, json['mode']),
      overbookLimit: (json['overbookLimit'] as num).toInt(),
      overbookUsed: (json['overbookUsed'] as num).toInt(),
      shiftId: json['shiftId'] as WallTime,
      start: json['start'] as WallTime,
    );

Map<String, dynamic> _$FreeTimeShiftToJson(FreeTimeShift instance) =>
    <String, dynamic>{
      'end': instance.end,
      'mode': instance.mode,
      'overbookLimit': instance.overbookLimit,
      'overbookUsed': instance.overbookUsed,
      'shiftId': instance.shiftId,
      'start': instance.start,
    };

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};
