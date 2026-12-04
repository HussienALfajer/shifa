// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_commands_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCommandsResult _$OfflineCommandsResultFromJson(
  Map<String, dynamic> json,
) => OfflineCommandsResult(
  results: (json['results'] as List<dynamic>)
      .map((e) => OfflineCommandResult.fromJson(e as Map<String, dynamic>))
      .toList(),
  serverTime: DateTime.parse(json['serverTime'] as String),
);

Map<String, dynamic> _$OfflineCommandsResultToJson(
  OfflineCommandsResult instance,
) => <String, dynamic>{
  'results': instance.results,
  'serverTime': instance.serverTime.toIso8601String(),
};
