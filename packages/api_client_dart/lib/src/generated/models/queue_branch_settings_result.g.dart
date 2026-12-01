// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_branch_settings_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueBranchSettingsResult _$QueueBranchSettingsResultFromJson(
  Map<String, dynamic> json,
) => QueueBranchSettingsResult(
  branch: QueueBranchSettings.fromJson(json['branch'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$QueueBranchSettingsResultToJson(
  QueueBranchSettingsResult instance,
) => <String, dynamic>{
  'branch': instance.branch,
  'updatedAt': instance.updatedAt.toIso8601String(),
};
