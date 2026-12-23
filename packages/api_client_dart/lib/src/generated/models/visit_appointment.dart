// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_status.dart';

part 'visit_appointment.g.dart';

@JsonSerializable()
class VisitAppointment {
  const VisitAppointment({
    required this.id,
    required this.inRoomSince,
    required this.queueNumber,
    required this.startsAt,
    required this.state,
  });

  factory VisitAppointment.fromJson(Map<String, Object?> json) =>
      _$VisitAppointmentFromJson(json);

  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? inRoomSince;
  @JsonKey(includeIfNull: true)
  final int? queueNumber;
  final DateTime startsAt;
  final AppointmentStatus state;

  Map<String, Object?> toJson() => _$VisitAppointmentToJson(this);
}
