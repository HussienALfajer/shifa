// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_status.dart';

part 'reply_appointment.g.dart';

@JsonSerializable()
class ReplyAppointment {
  const ReplyAppointment({
    required this.doctorName,
    required this.id,
    required this.startsAt,
    required this.state,
    required this.updatedAt,
  });

  factory ReplyAppointment.fromJson(Map<String, Object?> json) =>
      _$ReplyAppointmentFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? doctorName;
  final String id;
  final DateTime startsAt;
  final AppointmentStatus state;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$ReplyAppointmentToJson(this);
}
