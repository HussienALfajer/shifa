// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'appointment_queue.g.dart';

@JsonSerializable()
class AppointmentQueue {
  const AppointmentQueue({
    required this.ahead,
    required this.arrivedAt,
    required this.expectedAt,
    required this.number,
    required this.shiftEnd,
    required this.shiftStart,
  });

  factory AppointmentQueue.fromJson(Map<String, Object?> json) =>
      _$AppointmentQueueFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ahead;
  @JsonKey(includeIfNull: true)
  final DateTime? arrivedAt;
  final DateTime expectedAt;
  final int number;
  final DateTime shiftEnd;
  final DateTime shiftStart;

  Map<String, Object?> toJson() => _$AppointmentQueueToJson(this);
}
