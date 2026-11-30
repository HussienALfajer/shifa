// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'needs_moving_counts.dart';
import 'needs_moving_item.dart';

part 'needs_moving.g.dart';

@JsonSerializable()
class NeedsMoving {
  const NeedsMoving({
    required this.clinicPhone,
    required this.counts,
    required this.items,
    required this.timeZone,
  });

  factory NeedsMoving.fromJson(Map<String, Object?> json) =>
      _$NeedsMovingFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? clinicPhone;
  final NeedsMovingCounts counts;
  final List<NeedsMovingItem> items;
  final String timeZone;

  Map<String, Object?> toJson() => _$NeedsMovingToJson(this);
}
