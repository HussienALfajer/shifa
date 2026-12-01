// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'needs_moving_cause_count.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NeedsMovingCauseCount _$NeedsMovingCauseCountFromJson(
  Map<String, dynamic> json,
) => NeedsMovingCauseCount(
  cause: $enumDecode(_$NeedsMovingCauseEnumMap, json['cause']),
  count: (json['count'] as num).toInt(),
);

Map<String, dynamic> _$NeedsMovingCauseCountToJson(
  NeedsMovingCauseCount instance,
) => <String, dynamic>{'cause': instance.cause, 'count': instance.count};

const _$NeedsMovingCauseEnumMap = {
  NeedsMovingCause.doctorLeftBranch: 'doctor_left_branch',
  NeedsMovingCause.branchClosure: 'branch_closure',
  NeedsMovingCause.doctorLeave: 'doctor_leave',
  NeedsMovingCause.roomArchived: 'room_archived',
  NeedsMovingCause.typeLimits: 'type_limits',
  NeedsMovingCause.hoursChanged: 'hours_changed',
};
