// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'other_branch_shift.dart';

part 'other_branch_week.g.dart';

@JsonSerializable()
class OtherBranchWeek {
  const OtherBranchWeek({
    required this.branchId,
    required this.branchName,
    required this.shifts,
  });

  factory OtherBranchWeek.fromJson(Map<String, Object?> json) =>
      _$OtherBranchWeekFromJson(json);

  final String branchId;
  final String branchName;
  final List<OtherBranchShift> shifts;

  Map<String, Object?> toJson() => _$OtherBranchWeekToJson(this);
}
