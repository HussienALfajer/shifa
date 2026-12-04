// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_command_result.dart';

part 'offline_commands_result.g.dart';

@JsonSerializable()
class OfflineCommandsResult {
  const OfflineCommandsResult({
    required this.results,
    required this.serverTime,
  });

  factory OfflineCommandsResult.fromJson(Map<String, Object?> json) =>
      _$OfflineCommandsResultFromJson(json);

  final List<OfflineCommandResult> results;
  final DateTime serverTime;

  Map<String, Object?> toJson() => _$OfflineCommandsResultToJson(this);
}
