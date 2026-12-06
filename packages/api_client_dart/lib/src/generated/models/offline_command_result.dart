// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_conflict.dart';
import 'offline_created.dart';
import 'offline_notice.dart';
import 'offline_outcome.dart';
import 'offline_rejected.dart';
import 'offline_remaps.dart';

part 'offline_command_result.g.dart';

@JsonSerializable()
class OfflineCommandResult {
  const OfflineCommandResult({
    required this.commandId,
    required this.conflict,
    required this.created,
    required this.duplicateOf,
    required this.notice,
    required this.outcome,
    required this.rejected,
    required this.remaps,
  });

  factory OfflineCommandResult.fromJson(Map<String, Object?> json) =>
      _$OfflineCommandResultFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: true)
  final OfflineConflict? conflict;
  @JsonKey(includeIfNull: true)
  final OfflineCreated? created;
  final List<String> duplicateOf;
  @JsonKey(includeIfNull: true)
  final OfflineNotice? notice;
  final OfflineOutcome outcome;
  @JsonKey(includeIfNull: true)
  final OfflineRejected? rejected;
  final OfflineRemaps remaps;

  Map<String, Object?> toJson() => _$OfflineCommandResultToJson(this);
}
