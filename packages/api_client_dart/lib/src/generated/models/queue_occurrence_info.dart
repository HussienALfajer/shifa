// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'shift_mode.dart';

part 'queue_occurrence_info.g.dart';

@JsonSerializable()
class QueueOccurrenceInfo {
  const QueueOccurrenceInfo({
    required this.capacity,
    required this.date,
    required this.end,
    required this.mode,
    required this.start,
    required this.taken,
  });

  factory QueueOccurrenceInfo.fromJson(Map<String, Object?> json) =>
      _$QueueOccurrenceInfoFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? capacity;
  final String date;
  final DateTime end;
  final ShiftMode mode;
  final DateTime start;
  final int taken;

  Map<String, Object?> toJson() => _$QueueOccurrenceInfoToJson(this);
}
