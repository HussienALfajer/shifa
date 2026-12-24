// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_delay_reason.dart';

part 'queue_delay_request.g.dart';

@JsonSerializable()
class QueueDelayRequest {
  const QueueDelayRequest({
    required this.commandId,
    required this.deviceTime,
    this.deviceId,
    this.minutes,
    this.notify,
    this.reason,
    this.started,
  });

  factory QueueDelayRequest.fromJson(Map<String, Object?> json) =>
      _$QueueDelayRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: false)
  final int? minutes;
  @JsonKey(includeIfNull: false)
  final bool? notify;
  @JsonKey(includeIfNull: false)
  final QueueDelayReason? reason;
  @JsonKey(includeIfNull: false)
  final bool? started;

  Map<String, Object?> toJson() => _$QueueDelayRequestToJson(this);
}
