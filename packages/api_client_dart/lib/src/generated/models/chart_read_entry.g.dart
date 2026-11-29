// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chart_read_entry.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChartReadEntry _$ChartReadEntryFromJson(Map<String, dynamic> json) =>
    ChartReadEntry(
      actorName: json['actorName'] as String?,
      at: DateTime.parse(json['at'] as String),
      branchName: json['branchName'] as String?,
      roles: (json['roles'] as List<dynamic>)
          .map((e) => $enumDecode(_$SessionRoleEnumMap, e))
          .toList(),
      sensitiveIncluded: json['sensitiveIncluded'] as bool,
      support: json['support'] as bool,
      supportAgentName: json['supportAgentName'] as String?,
    );

Map<String, dynamic> _$ChartReadEntryToJson(ChartReadEntry instance) =>
    <String, dynamic>{
      'actorName': instance.actorName,
      'at': instance.at.toIso8601String(),
      'branchName': instance.branchName,
      'roles': instance.roles,
      'sensitiveIncluded': instance.sensitiveIncluded,
      'support': instance.support,
      'supportAgentName': instance.supportAgentName,
    };

const _$SessionRoleEnumMap = {
  SessionRole.owner: 'owner',
  SessionRole.doctor: 'doctor',
  SessionRole.receptionist: 'receptionist',
  SessionRole.assistant: 'assistant',
  SessionRole.accountant: 'accountant',
};
