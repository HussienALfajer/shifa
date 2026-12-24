// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_warning.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportWarning _$ReportWarningFromJson(Map<String, dynamic> json) =>
    ReportWarning(
      agents: (json['agents'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      key: $enumDecode(_$ReportWarningKeyEnumMap, json['key']),
    );

Map<String, dynamic> _$ReportWarningToJson(ReportWarning instance) =>
    <String, dynamic>{'agents': instance.agents, 'key': instance.key};

const _$ReportWarningKeyEnumMap = {
  ReportWarningKey.startsBeforeIssue: 'starts_before_issue',
  ReportWarningKey.allergyOmitted: 'allergy_omitted',
};
