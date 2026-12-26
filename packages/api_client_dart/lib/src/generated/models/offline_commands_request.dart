// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_command.dart';

part 'offline_commands_request.g.dart';

@JsonSerializable()
class OfflineCommandsRequest {
  const OfflineCommandsRequest({
    required this.commands,
    required this.deviceId,
    this.sentAt,
  });

  factory OfflineCommandsRequest.fromJson(Map<String, Object?> json) =>
      _$OfflineCommandsRequestFromJson(json);

  final List<OfflineCommand> commands;
  final String deviceId;
  @JsonKey(includeIfNull: false)
  final DateTime? sentAt;

  Map<String, Object?> toJson() => _$OfflineCommandsRequestToJson(this);
}
