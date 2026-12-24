// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'task_appointment.g.dart';

@JsonSerializable()
class TaskAppointment {
  const TaskAppointment({
    required this.doctorName,
    required this.id,
    required this.startsAt,
  });

  factory TaskAppointment.fromJson(Map<String, Object?> json) =>
      _$TaskAppointmentFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? doctorName;
  final String id;
  final DateTime startsAt;

  Map<String, Object?> toJson() => _$TaskAppointmentToJson(this);
}
