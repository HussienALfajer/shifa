// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_source.dart';
import 'appointment_status.dart';
import 'waiting_approval.dart';

part 'offline_appointment.g.dart';

@JsonSerializable()
class OfflineAppointment {
  const OfflineAppointment({
    required this.approval,
    required this.endsAt,
    required this.id,
    required this.memberId,
    required this.patientId,
    required this.queueId,
    required this.roomId,
    required this.source,
    required this.startsAt,
    required this.status,
    required this.ticketNumber,
    required this.typeId,
    required this.updatedAt,
  });

  factory OfflineAppointment.fromJson(Map<String, Object?> json) =>
      _$OfflineAppointmentFromJson(json);

  @JsonKey(includeIfNull: true)
  final WaitingApproval? approval;
  final DateTime endsAt;
  final String id;
  final String memberId;
  final String patientId;
  @JsonKey(includeIfNull: true)
  final String? queueId;
  @JsonKey(includeIfNull: true)
  final String? roomId;
  final AppointmentSource source;
  final DateTime startsAt;
  final AppointmentStatus status;
  @JsonKey(includeIfNull: true)
  final int? ticketNumber;
  final String typeId;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$OfflineAppointmentToJson(this);
}
