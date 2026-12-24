// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'confirm_channel.dart';

part 'confirm_appointment_request.g.dart';

@JsonSerializable()
class ConfirmAppointmentRequest {
  const ConfirmAppointmentRequest({
    required this.channel,
    required this.expectedUpdatedAt,
    this.replyId,
  });

  factory ConfirmAppointmentRequest.fromJson(Map<String, Object?> json) =>
      _$ConfirmAppointmentRequestFromJson(json);

  final ConfirmChannel channel;
  final DateTime expectedUpdatedAt;
  @JsonKey(includeIfNull: false)
  final String? replyId;

  Map<String, Object?> toJson() => _$ConfirmAppointmentRequestToJson(this);
}
