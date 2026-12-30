// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_source.dart';
import 'queue_choice.dart';

part 'create_appointment_request.g.dart';

@JsonSerializable()
class CreateAppointmentRequest {
  const CreateAppointmentRequest({
    required this.branchId,
    required this.doctorId,
    required this.id,
    required this.note,
    required this.overbook,
    required this.patientId,
    required this.queue,
    required this.roomId,
    required this.source,
    required this.start,
    required this.typeId,
    this.durationMinutes,
    this.followUpOfVisitId,
    this.planItemIds,
  });

  factory CreateAppointmentRequest.fromJson(Map<String, Object?> json) =>
      _$CreateAppointmentRequestFromJson(json);

  final String branchId;
  final String doctorId;
  @JsonKey(includeIfNull: false)
  final int? durationMinutes;
  @JsonKey(includeIfNull: false)
  final String? followUpOfVisitId;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? note;
  final bool overbook;
  final String patientId;
  @JsonKey(includeIfNull: false)
  final List<String>? planItemIds;
  @JsonKey(includeIfNull: true)
  final QueueChoice? queue;
  @JsonKey(includeIfNull: true)
  final String? roomId;
  final BookingSource source;
  @JsonKey(includeIfNull: true)
  final DateTime? start;
  final String typeId;

  Map<String, Object?> toJson() => _$CreateAppointmentRequestToJson(this);
}
