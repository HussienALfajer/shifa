// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_branch_settings.dart';

part 'queue_branch_settings_result.g.dart';

@JsonSerializable()
class QueueBranchSettingsResult {
  const QueueBranchSettingsResult({
    required this.branch,
    required this.updatedAt,
  });

  factory QueueBranchSettingsResult.fromJson(Map<String, Object?> json) =>
      _$QueueBranchSettingsResultFromJson(json);

  final QueueBranchSettings branch;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$QueueBranchSettingsResultToJson(this);
}
