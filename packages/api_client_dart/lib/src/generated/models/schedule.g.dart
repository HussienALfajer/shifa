// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Schedule _$ScheduleFromJson(Map<String, dynamic> json) => Schedule(
  branchId: json['branchId'] as String,
  current: json['current'] == null
      ? null
      : ScheduleWeek.fromJson(json['current'] as Map<String, dynamic>),
  memberId: json['memberId'] as String,
  otherBranches: (json['otherBranches'] as List<dynamic>)
      .map((e) => OtherBranchWeek.fromJson(e as Map<String, dynamic>))
      .toList(),
  overbookLimit: (json['overbookLimit'] as num).toInt(),
  pending: json['pending'] == null
      ? null
      : ScheduleWeek.fromJson(json['pending'] as Map<String, dynamic>),
  stepMinutes: (json['stepMinutes'] as num).toInt(),
  temporary: json['temporary'] == null
      ? null
      : ScheduleWeek.fromJson(json['temporary'] as Map<String, dynamic>),
  timeZone: json['timeZone'] as String,
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  movedToNeedsMoving: (json['movedToNeedsMoving'] as num?)?.toInt(),
);

Map<String, dynamic> _$ScheduleToJson(Schedule instance) => <String, dynamic>{
  'branchId': instance.branchId,
  'current': instance.current,
  'memberId': instance.memberId,
  'movedToNeedsMoving': ?instance.movedToNeedsMoving,
  'otherBranches': instance.otherBranches,
  'overbookLimit': instance.overbookLimit,
  'pending': instance.pending,
  'stepMinutes': instance.stepMinutes,
  'temporary': instance.temporary,
  'timeZone': instance.timeZone,
  'updatedAt': instance.updatedAt?.toIso8601String(),
};
