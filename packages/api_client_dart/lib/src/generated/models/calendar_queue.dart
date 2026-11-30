// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_queue_number.dart';
import 'wall_time.dart';

part 'calendar_queue.g.dart';

@JsonSerializable()
class CalendarQueue {
  const CalendarQueue({
    required this.capacity,
    required this.end,
    required this.numbers,
    required this.start,
    required this.taken,
  });

  factory CalendarQueue.fromJson(Map<String, Object?> json) =>
      _$CalendarQueueFromJson(json);

  final int capacity;
  final String end;
  final List<CalendarQueueNumber> numbers;
  final WallTime start;
  final int taken;

  Map<String, Object?> toJson() => _$CalendarQueueToJson(this);
}
