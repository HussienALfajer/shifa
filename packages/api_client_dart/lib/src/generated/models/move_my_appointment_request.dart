// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'move_my_appointment_request.g.dart';

@JsonSerializable()
class MoveMyAppointmentRequest {
  const MoveMyAppointmentRequest({
    required this.expectedUpdatedAt,
    required this.id,
    required this.startsAt,
  });

  factory MoveMyAppointmentRequest.fromJson(Map<String, Object?> json) =>
      _$MoveMyAppointmentRequestFromJson(json);

  final DateTime expectedUpdatedAt;
  final String id;
  final DateTime startsAt;

  Map<String, Object?> toJson() => _$MoveMyAppointmentRequestToJson(this);
}
