// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'resolved_shift.dart';

part 'resolved_shift_list.g.dart';

@JsonSerializable()
class ResolvedShiftList {
  const ResolvedShiftList({required this.shifts, required this.timeZone});

  factory ResolvedShiftList.fromJson(Map<String, Object?> json) =>
      _$ResolvedShiftListFromJson(json);

  final List<ResolvedShift> shifts;
  final String timeZone;

  Map<String, Object?> toJson() => _$ResolvedShiftListToJson(this);
}
