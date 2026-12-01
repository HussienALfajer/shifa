// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'shift_mode.dart';

part 'queue_next_occurrence.g.dart';

@JsonSerializable()
class QueueNextOccurrence {
  const QueueNextOccurrence({
    required this.bookedCount,
    required this.end,
    required this.mode,
    required this.start,
  });

  factory QueueNextOccurrence.fromJson(Map<String, Object?> json) =>
      _$QueueNextOccurrenceFromJson(json);

  final int bookedCount;
  final DateTime end;
  final ShiftMode mode;
  final DateTime start;

  Map<String, Object?> toJson() => _$QueueNextOccurrenceToJson(this);
}
