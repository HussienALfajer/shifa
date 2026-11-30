// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'free_slot.dart';
import 'free_time_shift.dart';
import 'queue_occurrence.dart';

part 'free_time_day.g.dart';

@JsonSerializable()
class FreeTimeDay {
  const FreeTimeDay({
    required this.date,
    required this.queues,
    required this.shifts,
    required this.slots,
  });

  factory FreeTimeDay.fromJson(Map<String, Object?> json) =>
      _$FreeTimeDayFromJson(json);

  final String date;
  final List<QueueOccurrence> queues;
  final List<FreeTimeShift> shifts;
  final List<FreeSlot> slots;

  Map<String, Object?> toJson() => _$FreeTimeDayToJson(this);
}
