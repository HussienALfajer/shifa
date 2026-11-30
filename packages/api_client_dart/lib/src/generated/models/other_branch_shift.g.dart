// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'other_branch_shift.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OtherBranchShift _$OtherBranchShiftFromJson(Map<String, dynamic> json) =>
    OtherBranchShift(
      end: json['end'] as WallTime,
      start: json['start'] as WallTime,
      weekday: (json['weekday'] as num).toInt(),
    );

Map<String, dynamic> _$OtherBranchShiftToJson(OtherBranchShift instance) =>
    <String, dynamic>{
      'end': instance.end,
      'start': instance.start,
      'weekday': instance.weekday,
    };
