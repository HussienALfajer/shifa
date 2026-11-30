// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'calendar_queue_number.g.dart';

@JsonSerializable()
class CalendarQueueNumber {
  const CalendarQueueNumber({
    required this.appointmentId,
    required this.expectedAt,
    required this.number,
    required this.overbooked,
    required this.patientName,
  });

  factory CalendarQueueNumber.fromJson(Map<String, Object?> json) =>
      _$CalendarQueueNumberFromJson(json);

  final String appointmentId;
  final DateTime expectedAt;
  final int number;
  final bool overbooked;
  final String patientName;

  Map<String, Object?> toJson() => _$CalendarQueueNumberToJson(this);
}
