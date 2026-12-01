// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'needs_moving_cause.dart';

part 'needs_moving_cause_count.g.dart';

@JsonSerializable()
class NeedsMovingCauseCount {
  const NeedsMovingCauseCount({required this.cause, required this.count});

  factory NeedsMovingCauseCount.fromJson(Map<String, Object?> json) =>
      _$NeedsMovingCauseCountFromJson(json);

  final NeedsMovingCause cause;
  final int count;

  Map<String, Object?> toJson() => _$NeedsMovingCauseCountToJson(this);
}
