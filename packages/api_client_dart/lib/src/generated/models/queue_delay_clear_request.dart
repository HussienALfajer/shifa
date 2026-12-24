// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_delay_clear_request.g.dart';

@JsonSerializable()
class QueueDelayClearRequest {
  const QueueDelayClearRequest({
    required this.commandId,
    required this.deviceTime,
    this.deviceId,
    this.notify,
  });

  factory QueueDelayClearRequest.fromJson(Map<String, Object?> json) =>
      _$QueueDelayClearRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: false)
  final bool? notify;

  Map<String, Object?> toJson() => _$QueueDelayClearRequestToJson(this);
}
