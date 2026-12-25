// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'cancel_my_appointment_request.g.dart';

@JsonSerializable()
class CancelMyAppointmentRequest {
  const CancelMyAppointmentRequest({
    required this.commandId,
    required this.expectedUpdatedAt,
  });

  factory CancelMyAppointmentRequest.fromJson(Map<String, Object?> json) =>
      _$CancelMyAppointmentRequestFromJson(json);

  final String commandId;
  final DateTime expectedUpdatedAt;

  Map<String, Object?> toJson() => _$CancelMyAppointmentRequestToJson(this);
}
