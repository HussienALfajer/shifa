// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_choice.dart';

part 'reschedule_appointment_request.g.dart';

@JsonSerializable()
class RescheduleAppointmentRequest {
  const RescheduleAppointmentRequest({
    required this.doctorId,
    required this.expectedUpdatedAt,
    required this.overbook,
    required this.queue,
    required this.roomId,
    required this.start,
    required this.typeId,
  });

  factory RescheduleAppointmentRequest.fromJson(Map<String, Object?> json) =>
      _$RescheduleAppointmentRequestFromJson(json);

  final String doctorId;
  final DateTime expectedUpdatedAt;
  final bool overbook;
  @JsonKey(includeIfNull: true)
  final QueueChoice? queue;
  @JsonKey(includeIfNull: true)
  final String? roomId;
  @JsonKey(includeIfNull: true)
  final DateTime? start;
  final String typeId;

  Map<String, Object?> toJson() => _$RescheduleAppointmentRequestToJson(this);
}
