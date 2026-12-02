// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_room_request.g.dart';

@JsonSerializable()
class QueueRoomRequest {
  const QueueRoomRequest({
    required this.commandId,
    required this.deviceTime,
    required this.roomId,
    this.deviceId,
  });

  factory QueueRoomRequest.fromJson(Map<String, Object?> json) =>
      _$QueueRoomRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: true)
  final String? roomId;

  Map<String, Object?> toJson() => _$QueueRoomRequestToJson(this);
}
