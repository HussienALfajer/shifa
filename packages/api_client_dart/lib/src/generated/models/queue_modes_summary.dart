// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'shift_mode.dart';

part 'queue_modes_summary.g.dart';

@JsonSerializable()
class QueueModesSummary {
  const QueueModesSummary({required this.modes, required this.weekdays});

  factory QueueModesSummary.fromJson(Map<String, Object?> json) =>
      _$QueueModesSummaryFromJson(json);

  final List<ShiftMode> modes;
  final List<int> weekdays;

  Map<String, Object?> toJson() => _$QueueModesSummaryToJson(this);
}
