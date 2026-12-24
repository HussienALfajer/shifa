// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'wall_time.dart';

part 'open_range.g.dart';

@JsonSerializable()
class OpenRange {
  const OpenRange({required this.end, required this.start});

  factory OpenRange.fromJson(Map<String, Object?> json) =>
      _$OpenRangeFromJson(json);

  final WallTime end;
  final WallTime start;

  Map<String, Object?> toJson() => _$OpenRangeToJson(this);
}
