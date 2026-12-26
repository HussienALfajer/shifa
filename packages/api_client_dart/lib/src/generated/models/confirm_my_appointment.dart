// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'confirm_my_appointment.g.dart';

@JsonSerializable()
class ConfirmMyAppointment {
  const ConfirmMyAppointment({
    required this.commandId,
    required this.expectedUpdatedAt,
    this.pressedAt,
  });

  factory ConfirmMyAppointment.fromJson(Map<String, Object?> json) =>
      _$ConfirmMyAppointmentFromJson(json);

  final String commandId;
  final DateTime expectedUpdatedAt;
  @JsonKey(includeIfNull: false)
  final DateTime? pressedAt;

  Map<String, Object?> toJson() => _$ConfirmMyAppointmentToJson(this);
}
