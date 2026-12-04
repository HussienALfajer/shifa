// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'create_patient_request.dart';
import 'queue_move_to.dart';

part 'offline_command_payload.g.dart';

@JsonSerializable()
class OfflineCommandPayload {
  const OfflineCommandPayload({
    this.afterAppointmentId,
    this.appointmentId,
    this.branchId,
    this.doctorMemberId,
    this.doneAppointmentId,
    this.minutes,
    this.patient,
    this.patientRef,
    this.provisionalFileNumber,
    this.provisionalTicketNumber,
    this.provisionalToken,
    this.queueId,
    this.reason,
    this.roomId,
    this.started,
    this.to,
    this.typeId,
  });

  factory OfflineCommandPayload.fromJson(Map<String, Object?> json) =>
      _$OfflineCommandPayloadFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? afterAppointmentId;
  @JsonKey(includeIfNull: false)
  final String? appointmentId;
  @JsonKey(includeIfNull: false)
  final String? branchId;
  @JsonKey(includeIfNull: false)
  final String? doctorMemberId;
  @JsonKey(includeIfNull: false)
  final String? doneAppointmentId;
  @JsonKey(includeIfNull: false)
  final int? minutes;
  @JsonKey(includeIfNull: false)
  final CreatePatientRequest? patient;
  @JsonKey(includeIfNull: false)
  final String? patientRef;
  @JsonKey(includeIfNull: false)
  final int? provisionalFileNumber;
  @JsonKey(includeIfNull: false)
  final int? provisionalTicketNumber;
  @JsonKey(includeIfNull: false)
  final String? provisionalToken;
  @JsonKey(includeIfNull: false)
  final String? queueId;
  @JsonKey(includeIfNull: false)
  final String? reason;
  @JsonKey(includeIfNull: false)
  final String? roomId;
  @JsonKey(includeIfNull: false)
  final bool? started;
  @JsonKey(includeIfNull: false)
  final QueueMoveTo? to;
  @JsonKey(includeIfNull: false)
  final String? typeId;

  Map<String, Object?> toJson() => _$OfflineCommandPayloadToJson(this);
}
