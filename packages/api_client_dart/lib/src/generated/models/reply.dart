// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'reply_appointment.dart';
import 'reply_handled.dart';
import 'reply_kind.dart';
import 'task_patient.dart';

part 'reply.g.dart';

@JsonSerializable()
class Reply {
  const Reply({
    required this.appointment,
    required this.at,
    required this.handled,
    required this.id,
    required this.kind,
    required this.patient,
  });

  factory Reply.fromJson(Map<String, Object?> json) => _$ReplyFromJson(json);

  final ReplyAppointment appointment;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final ReplyHandled? handled;
  final String id;
  final ReplyKind kind;
  final TaskPatient patient;

  Map<String, Object?> toJson() => _$ReplyToJson(this);
}
