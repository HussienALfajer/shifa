// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_doctor.dart';
import 'queue_entry.dart';
import 'queue_occurrence_info.dart';

part 'queue_list.g.dart';

@JsonSerializable()
class QueueList {
  const QueueList({
    required this.doctor,
    required this.entries,
    required this.occurrence,
    required this.queueId,
    required this.timeZone,
  });

  factory QueueList.fromJson(Map<String, Object?> json) =>
      _$QueueListFromJson(json);

  final QueueDoctor doctor;
  final List<QueueEntry> entries;
  final QueueOccurrenceInfo occurrence;
  final String queueId;
  final String timeZone;

  Map<String, Object?> toJson() => _$QueueListToJson(this);
}
