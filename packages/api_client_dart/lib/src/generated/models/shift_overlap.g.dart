// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'shift_overlap.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ShiftOverlap _$ShiftOverlapFromJson(Map<String, dynamic> json) => ShiftOverlap(
  end: json['end'] as String,
  otherBranchId: json['otherBranchId'] as String,
  otherBranchName: json['otherBranchName'] as String,
  otherEnd: json['otherEnd'] as String,
  otherStart: json['otherStart'] as String,
  start: json['start'] as String,
  weekday: (json['weekday'] as num).toInt(),
);

Map<String, dynamic> _$ShiftOverlapToJson(ShiftOverlap instance) =>
    <String, dynamic>{
      'end': instance.end,
      'otherBranchId': instance.otherBranchId,
      'otherBranchName': instance.otherBranchName,
      'otherEnd': instance.otherEnd,
      'otherStart': instance.otherStart,
      'start': instance.start,
      'weekday': instance.weekday,
    };
