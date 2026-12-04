// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_command_payload.dart';
import 'offline_command_type.dart';

part 'offline_command.g.dart';

@JsonSerializable()
class OfflineCommand {
  const OfflineCommand({
    required this.commandId,
    required this.deviceTime,
    required this.payload,
    required this.type,
  });

  factory OfflineCommand.fromJson(Map<String, Object?> json) =>
      _$OfflineCommandFromJson(json);

  final String commandId;
  final DateTime deviceTime;
  final OfflineCommandPayload payload;
  final OfflineCommandType type;

  Map<String, Object?> toJson() => _$OfflineCommandToJson(this);
}
