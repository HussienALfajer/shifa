// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_schedule_exception_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateScheduleExceptionRequest _$CreateScheduleExceptionRequestFromJson(
  Map<String, dynamic> json,
) => CreateScheduleExceptionRequest(
  branchId: json['branchId'] as String,
  capacity: (json['capacity'] as num?)?.toInt(),
  endTime: json['endTime'] as WallTime?,
  from: json['from'] as String,
  kind: $enumDecode(_$ExceptionKindEnumMap, json['kind']),
  memberId: json['memberId'] as String?,
  mode: $enumDecodeNullable(_$ShiftModeEnumMap, json['mode']),
  reasonKey: json['reasonKey'] as String?,
  reasonText: json['reasonText'] as String?,
  startTime: json['startTime'] as WallTime?,
  stepMinutes: (json['stepMinutes'] as num?)?.toInt(),
  to: json['to'] as String,
);

Map<String, dynamic> _$CreateScheduleExceptionRequestToJson(
  CreateScheduleExceptionRequest instance,
) => <String, dynamic>{
  'branchId': instance.branchId,
  'capacity': instance.capacity,
  'endTime': instance.endTime,
  'from': instance.from,
  'kind': instance.kind,
  'memberId': instance.memberId,
  'mode': instance.mode,
  'reasonKey': instance.reasonKey,
  'reasonText': instance.reasonText,
  'startTime': instance.startTime,
  'stepMinutes': instance.stepMinutes,
  'to': instance.to,
};

const _$ExceptionKindEnumMap = {
  ExceptionKind.leave: 'leave',
  ExceptionKind.extra: 'extra',
  ExceptionKind.closure: 'closure',
};

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};
