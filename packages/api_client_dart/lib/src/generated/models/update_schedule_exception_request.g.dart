// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_schedule_exception_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateScheduleExceptionRequest _$UpdateScheduleExceptionRequestFromJson(
  Map<String, dynamic> json,
) => UpdateScheduleExceptionRequest(
  capacity: (json['capacity'] as num?)?.toInt(),
  endTime: json['endTime'] as WallTime?,
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
  from: json['from'] as String,
  mode: $enumDecodeNullable(_$ShiftModeEnumMap, json['mode']),
  reasonKey: json['reasonKey'] as String?,
  reasonText: json['reasonText'] as String?,
  startTime: json['startTime'] as WallTime?,
  stepMinutes: (json['stepMinutes'] as num?)?.toInt(),
  to: json['to'] as String,
);

Map<String, dynamic> _$UpdateScheduleExceptionRequestToJson(
  UpdateScheduleExceptionRequest instance,
) => <String, dynamic>{
  'capacity': instance.capacity,
  'endTime': instance.endTime,
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
  'from': instance.from,
  'mode': instance.mode,
  'reasonKey': instance.reasonKey,
  'reasonText': instance.reasonText,
  'startTime': instance.startTime,
  'stepMinutes': instance.stepMinutes,
  'to': instance.to,
};

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};
