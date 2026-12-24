// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_event.dart';
import 'task_action.dart';
import 'task_appointment.dart';
import 'task_holder.dart';
import 'task_patient.dart';
import 'task_reason_key.dart';

part 'task.g.dart';

@JsonSerializable()
class Task {
  const Task({
    required this.allowed,
    required this.appointment,
    required this.callOnly,
    required this.closesAt,
    required this.dueDate,
    required this.event,
    required this.id,
    required this.patient,
    required this.phone,
    required this.reason,
    required this.taken,
    required this.text,
    required this.version,
  });

  factory Task.fromJson(Map<String, Object?> json) => _$TaskFromJson(json);

  final List<TaskAction> allowed;
  @JsonKey(includeIfNull: true)
  final TaskAppointment? appointment;
  final bool callOnly;
  final DateTime closesAt;
  @JsonKey(includeIfNull: true)
  final String? dueDate;
  final MessageEvent event;
  final String id;
  final TaskPatient patient;
  @JsonKey(includeIfNull: true)
  final String? phone;
  final TaskReasonKey reason;
  @JsonKey(includeIfNull: true)
  final TaskHolder? taken;
  @JsonKey(includeIfNull: true)
  final String? text;
  final int version;

  Map<String, Object?> toJson() => _$TaskToJson(this);
}
