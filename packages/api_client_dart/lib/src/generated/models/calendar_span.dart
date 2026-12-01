// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'wall_time.dart';

part 'calendar_span.g.dart';

@JsonSerializable()
class CalendarSpan {
  const CalendarSpan({required this.end, required this.start});

  factory CalendarSpan.fromJson(Map<String, Object?> json) =>
      _$CalendarSpanFromJson(json);

  final String end;
  final WallTime start;

  Map<String, Object?> toJson() => _$CalendarSpanToJson(this);
}
