// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'wall_time.dart';

part 'other_branch_shift.g.dart';

@JsonSerializable()
class OtherBranchShift {
  const OtherBranchShift({
    required this.end,
    required this.start,
    required this.weekday,
  });

  factory OtherBranchShift.fromJson(Map<String, Object?> json) =>
      _$OtherBranchShiftFromJson(json);

  final WallTime end;
  final WallTime start;
  final int weekday;

  Map<String, Object?> toJson() => _$OtherBranchShiftToJson(this);
}
