// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_status.dart';

part 'follow_up_appointment.g.dart';

@JsonSerializable()
class FollowUpAppointment {
  const FollowUpAppointment({
    required this.id,
    required this.startsAt,
    required this.state,
  });

  factory FollowUpAppointment.fromJson(Map<String, Object?> json) =>
      _$FollowUpAppointmentFromJson(json);

  final String id;
  final DateTime startsAt;
  final AppointmentStatus state;

  Map<String, Object?> toJson() => _$FollowUpAppointmentToJson(this);
}
