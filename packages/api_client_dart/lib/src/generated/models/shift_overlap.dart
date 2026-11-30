// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'shift_overlap.g.dart';

@JsonSerializable()
class ShiftOverlap {
  const ShiftOverlap({
    required this.end,
    required this.otherBranchId,
    required this.otherBranchName,
    required this.otherEnd,
    required this.otherStart,
    required this.start,
    required this.weekday,
  });

  factory ShiftOverlap.fromJson(Map<String, Object?> json) =>
      _$ShiftOverlapFromJson(json);

  final String end;
  final String otherBranchId;
  final String otherBranchName;
  final String otherEnd;
  final String otherStart;
  final String start;
  final int weekday;

  Map<String, Object?> toJson() => _$ShiftOverlapToJson(this);
}
