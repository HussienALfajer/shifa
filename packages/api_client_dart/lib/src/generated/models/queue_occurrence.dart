// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'wall_time.dart';

part 'queue_occurrence.g.dart';

@JsonSerializable()
class QueueOccurrence {
  const QueueOccurrence({
    required this.capacity,
    required this.date,
    required this.end,
    required this.nextExpectedAt,
    required this.nextNumber,
    required this.shiftId,
    required this.start,
    required this.taken,
  });

  factory QueueOccurrence.fromJson(Map<String, Object?> json) =>
      _$QueueOccurrenceFromJson(json);

  final int capacity;
  final String date;
  final WallTime end;
  final DateTime nextExpectedAt;
  final int nextNumber;
  final WallTime shiftId;
  final WallTime start;
  final int taken;

  Map<String, Object?> toJson() => _$QueueOccurrenceToJson(this);
}
