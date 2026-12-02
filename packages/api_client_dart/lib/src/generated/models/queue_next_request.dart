// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_next_request.g.dart';

@JsonSerializable()
class QueueNextRequest {
  const QueueNextRequest({
    required this.commandId,
    required this.deviceTime,
    this.deviceId,
    this.expectVersion,
  });

  factory QueueNextRequest.fromJson(Map<String, Object?> json) =>
      _$QueueNextRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: false)
  final int? expectVersion;

  Map<String, Object?> toJson() => _$QueueNextRequestToJson(this);
}
