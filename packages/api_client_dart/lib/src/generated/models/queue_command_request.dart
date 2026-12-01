// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_command_request.g.dart';

@JsonSerializable()
class QueueCommandRequest {
  const QueueCommandRequest({
    required this.commandId,
    required this.deviceTime,
    this.deviceId,
  });

  factory QueueCommandRequest.fromJson(Map<String, Object?> json) =>
      _$QueueCommandRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;

  Map<String, Object?> toJson() => _$QueueCommandRequestToJson(this);
}
