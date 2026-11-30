// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'other_branch_week.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OtherBranchWeek _$OtherBranchWeekFromJson(Map<String, dynamic> json) =>
    OtherBranchWeek(
      branchId: json['branchId'] as String,
      branchName: json['branchName'] as String,
      shifts: (json['shifts'] as List<dynamic>)
          .map((e) => OtherBranchShift.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OtherBranchWeekToJson(OtherBranchWeek instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'branchName': instance.branchName,
      'shifts': instance.shifts,
    };
