// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_exception.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleException _$ScheduleExceptionFromJson(Map<String, dynamic> json) =>
    ScheduleException(
      affectedCount: (json['affectedCount'] as num).toInt(),
      branchId: json['branchId'] as String?,
      capacity: (json['capacity'] as num?)?.toInt(),
      createdAt: DateTime.parse(json['createdAt'] as String),
      createdByName: json['createdByName'] as String?,
      doctorName: json['doctorName'] as String?,
      endTime: json['endTime'] as WallTime?,
      from: json['from'] as String,
      id: json['id'] as String,
      inactive: json['inactive'] as bool,
      kind: $enumDecode(_$ExceptionKindEnumMap, json['kind']),
      memberId: json['memberId'] as String?,
      mode: $enumDecodeNullable(_$ShiftModeEnumMap, json['mode']),
      reasonKey: $enumDecodeNullable(
        _$ExceptionReasonKeyEnumMap,
        json['reasonKey'],
      ),
      reasonText: json['reasonText'] as String?,
      removedAt: json['removedAt'] == null
          ? null
          : DateTime.parse(json['removedAt'] as String),
      startTime: json['startTime'] as WallTime?,
      stepMinutes: (json['stepMinutes'] as num?)?.toInt(),
      to: json['to'] as String,
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      movedToNeedsMoving: (json['movedToNeedsMoving'] as num?)?.toInt(),
      returnedFromNeedsMoving: (json['returnedFromNeedsMoving'] as num?)
          ?.toInt(),
    );

Map<String, dynamic> _$ScheduleExceptionToJson(ScheduleException instance) =>
    <String, dynamic>{
      'affectedCount': instance.affectedCount,
      'branchId': instance.branchId,
      'capacity': instance.capacity,
      'createdAt': instance.createdAt.toIso8601String(),
      'createdByName': instance.createdByName,
      'doctorName': instance.doctorName,
      'endTime': instance.endTime,
      'from': instance.from,
      'id': instance.id,
      'inactive': instance.inactive,
      'kind': instance.kind,
      'memberId': instance.memberId,
      'mode': instance.mode,
      'movedToNeedsMoving': ?instance.movedToNeedsMoving,
      'reasonKey': instance.reasonKey,
      'reasonText': instance.reasonText,
      'removedAt': instance.removedAt?.toIso8601String(),
      'returnedFromNeedsMoving': ?instance.returnedFromNeedsMoving,
      'startTime': instance.startTime,
      'stepMinutes': instance.stepMinutes,
      'to': instance.to,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$ExceptionKindEnumMap = {
  ExceptionKind.leave: 'leave',
  ExceptionKind.extra: 'extra',
  ExceptionKind.closure: 'closure',
};

const _$ShiftModeEnumMap = {ShiftMode.slot: 'slot', ShiftMode.queue: 'queue'};

const _$ExceptionReasonKeyEnumMap = {
  ExceptionReasonKey.travel: 'travel',
  ExceptionReasonKey.sick: 'sick',
  ExceptionReasonKey.personal: 'personal',
  ExceptionReasonKey.conference: 'conference',
  ExceptionReasonKey.holiday: 'holiday',
  ExceptionReasonKey.power: 'power',
  ExceptionReasonKey.maintenance: 'maintenance',
  ExceptionReasonKey.other: 'other',
};
