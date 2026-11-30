// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'needs_moving_cause_count.dart';
import 'needs_moving_doctor_count.dart';

part 'needs_moving_counts.g.dart';

@JsonSerializable()
class NeedsMovingCounts {
  const NeedsMovingCounts({
    required this.byCause,
    required this.byDoctor,
    required this.total,
  });

  factory NeedsMovingCounts.fromJson(Map<String, Object?> json) =>
      _$NeedsMovingCountsFromJson(json);

  final List<NeedsMovingCauseCount> byCause;
  final List<NeedsMovingDoctorCount> byDoctor;
  final int total;

  Map<String, Object?> toJson() => _$NeedsMovingCountsToJson(this);
}
