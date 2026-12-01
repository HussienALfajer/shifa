// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'calendar_queue_fill.g.dart';

@JsonSerializable()
class CalendarQueueFill {
  const CalendarQueueFill({required this.capacity, required this.taken});

  factory CalendarQueueFill.fromJson(Map<String, Object?> json) =>
      _$CalendarQueueFillFromJson(json);

  final int capacity;
  final int taken;

  Map<String, Object?> toJson() => _$CalendarQueueFillToJson(this);
}
