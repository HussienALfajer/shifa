// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_move_to.dart';

part 'queue_move_request.g.dart';

@JsonSerializable()
class QueueMoveRequest {
  const QueueMoveRequest({
    required this.commandId,
    required this.deviceTime,
    required this.expectVersion,
    required this.to,
    this.appointmentId,
    this.deviceId,
  });

  factory QueueMoveRequest.fromJson(Map<String, Object?> json) =>
      _$QueueMoveRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? appointmentId;
  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  final int expectVersion;
  final QueueMoveTo to;

  Map<String, Object?> toJson() => _$QueueMoveRequestToJson(this);
}
