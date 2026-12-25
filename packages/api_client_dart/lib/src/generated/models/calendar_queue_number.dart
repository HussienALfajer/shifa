// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_source.dart';
import 'appointment_status.dart';
import 'waiting_approval.dart';

part 'calendar_queue_number.g.dart';

@JsonSerializable()
class CalendarQueueNumber {
  const CalendarQueueNumber({
    required this.appointmentId,
    required this.approval,
    required this.arrivedAt,
    required this.expectedAt,
    required this.number,
    required this.overbooked,
    required this.patientName,
    required this.source,
    required this.status,
    this.similar,
  });

  factory CalendarQueueNumber.fromJson(Map<String, Object?> json) =>
      _$CalendarQueueNumberFromJson(json);

  final String appointmentId;
  @JsonKey(includeIfNull: true)
  final WaitingApproval? approval;
  @JsonKey(includeIfNull: true)
  final DateTime? arrivedAt;
  final DateTime expectedAt;
  final int number;
  final bool overbooked;
  final String patientName;
  @JsonKey(includeIfNull: false)
  final bool? similar;
  final AppointmentSource source;
  final AppointmentStatus status;

  Map<String, Object?> toJson() => _$CalendarQueueNumberToJson(this);
}
