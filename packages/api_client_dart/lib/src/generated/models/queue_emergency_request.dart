// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'emergency_reason.dart';

part 'queue_emergency_request.g.dart';

@JsonSerializable()
class QueueEmergencyRequest {
  const QueueEmergencyRequest({
    required this.commandId,
    required this.deviceTime,
    required this.reason,
    this.deviceId,
  });

  factory QueueEmergencyRequest.fromJson(Map<String, Object?> json) =>
      _$QueueEmergencyRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  final EmergencyReason reason;

  Map<String, Object?> toJson() => _$QueueEmergencyRequestToJson(this);
}
