// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'needs_moving_count.g.dart';

@JsonSerializable()
class NeedsMovingCount {
  const NeedsMovingCount({required this.count});

  factory NeedsMovingCount.fromJson(Map<String, Object?> json) =>
      _$NeedsMovingCountFromJson(json);

  final int count;

  Map<String, Object?> toJson() => _$NeedsMovingCountToJson(this);
}
