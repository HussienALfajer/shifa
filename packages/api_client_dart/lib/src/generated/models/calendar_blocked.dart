// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_blocked_kind.dart';
import 'wall_time.dart';

part 'calendar_blocked.g.dart';

@JsonSerializable()
class CalendarBlocked {
  const CalendarBlocked({
    required this.end,
    required this.kind,
    required this.reason,
    required this.start,
  });

  factory CalendarBlocked.fromJson(Map<String, Object?> json) =>
      _$CalendarBlockedFromJson(json);

  final String end;
  final CalendarBlockedKind kind;
  @JsonKey(includeIfNull: true)
  final String? reason;
  final WallTime start;

  Map<String, Object?> toJson() => _$CalendarBlockedToJson(this);
}
