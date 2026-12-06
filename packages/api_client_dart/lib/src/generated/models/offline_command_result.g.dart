// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_command_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCommandResult _$OfflineCommandResultFromJson(
  Map<String, dynamic> json,
) => OfflineCommandResult(
  commandId: json['commandId'] as String,
  conflict: json['conflict'] == null
      ? null
      : OfflineConflict.fromJson(json['conflict'] as Map<String, dynamic>),
  created: json['created'] == null
      ? null
      : OfflineCreated.fromJson(json['created'] as Map<String, dynamic>),
  duplicateOf: (json['duplicateOf'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  notice: json['notice'] == null
      ? null
      : OfflineNotice.fromJson(json['notice'] as Map<String, dynamic>),
  outcome: $enumDecode(_$OfflineOutcomeEnumMap, json['outcome']),
  rejected: json['rejected'] == null
      ? null
      : OfflineRejected.fromJson(json['rejected'] as Map<String, dynamic>),
  remaps: OfflineRemaps.fromJson(json['remaps'] as Map<String, dynamic>),
);

Map<String, dynamic> _$OfflineCommandResultToJson(
  OfflineCommandResult instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'conflict': instance.conflict,
  'created': instance.created,
  'duplicateOf': instance.duplicateOf,
  'notice': instance.notice,
  'outcome': instance.outcome,
  'rejected': instance.rejected,
  'remaps': instance.remaps,
};

const _$OfflineOutcomeEnumMap = {
  OfflineOutcome.applied: 'applied',
  OfflineOutcome.replayed: 'replayed',
  OfflineOutcome.conflict: 'conflict',
  OfflineOutcome.rejected: 'rejected',
};
